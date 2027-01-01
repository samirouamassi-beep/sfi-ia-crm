import { notFound } from "next/navigation";
import { changerStatutCommerce } from "@/app/actions";
import { BoutonAction } from "@/components/formulaire";
import { Badge, boutonPrincipal, boutonSecondaire, EnTete } from "@/components/ui";
import { exigerUtilisateur } from "@/lib/contexte";
import { prisma } from "@/lib/db";
import { infosPays, STATUTS_COMMERCE } from "@/lib/listes";

export const metadata = { title: "Administration" };

export default async function Admin() {
  const u = await exigerUtilisateur("/admin");
  if (!u.admin) notFound();
  // Ordre alphabétique des statuts : EN_ATTENTE, SUSPENDU, VALIDE.
  const commerces = await prisma.commerce.findMany({ include: { proprietaire: { select: { nom: true, email: true } } }, orderBy: [{ statut: "asc" }, { createdAt: "desc" }], take: 200 });
  return (
    <>
      <EnTete titre="Commerces" sousTitre="Vérifiez l'identifiant et l'adresse avant de valider." />
      {commerces.length === 0 && <p className="py-8 text-center text-slate-700">Aucun commerce inscrit.</p>}
      <ul className="divide-y divide-slate-200">
        {commerces.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="min-w-0">
              <p className="font-bold">{c.nom} <Badge>{STATUTS_COMMERCE[c.statut]}</Badge></p>
              <p className="text-slate-700">{c.type} · {c.adresse}, {c.ville} ({infosPays(c.pays).nom})</p>
              <p className="text-sm text-slate-600">{infosPays(c.pays).identifiant} {c.identifiant} · {c.telephone} · {c.proprietaire.nom}, {c.proprietaire.email}</p>
            </div>
            <div className="flex gap-2">
              {c.statut !== "VALIDE" && <BoutonAction action={changerStatutCommerce.bind(null, c.id, "VALIDE")} className={boutonPrincipal}>Valider</BoutonAction>}
              {c.statut !== "SUSPENDU" && <BoutonAction action={changerStatutCommerce.bind(null, c.id, "SUSPENDU")} className={boutonSecondaire} confirmation={`Suspendre ${c.nom} ?`}>Suspendre</BoutonAction>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
