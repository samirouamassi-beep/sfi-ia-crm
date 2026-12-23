import Link from "next/link";
import { notFound } from "next/navigation";
import { TableDocuments } from "@/components/table-documents";
import { boutonPrincipal, boutonSecondaire, Carte, EnTete, inputClass, Pagination } from "@/components/ui";
import type { Prisma } from "@/generated/prisma/client";
import { contexte } from "@/lib/contexte";
import { permissionDocument } from "@/lib/droits";
import { lireParams } from "@/lib/liste-url";
import { STATUTS, typeDepuisSegment, TYPES_DOCUMENT } from "@/lib/listes";

const TAILLE = 50;

export async function generateMetadata({ params }: PageProps<"/ventes/[type]">) {
  const t = typeDepuisSegment((await params).type);
  return { title: t ? TYPES_DOCUMENT[t].pluriel : undefined };
}

export default async function Page({ params, searchParams }: PageProps<"/ventes/[type]">) {
  const ctx = await contexte();
  const segment = (await params).type;
  const type = typeDepuisSegment(segment);
  if (!type) notFound();
  const t = TYPES_DOCUMENT[type];
  const chemin = `/ventes/${segment}`;
  const { q, page, lien, params: p } = lireParams(await searchParams, chemin);
  const statut = STATUTS[type].includes(p.statut) ? p.statut : "";

  const where: Prisma.DocumentWhereInput = { type };
  if (q) {
    const contient = { contains: q, mode: "insensitive" as const };
    where.OR = [{ numero: contient }, { objet: contient }, { referenceClient: contient }, { client: { nom: contient } }];
  }
  // « Payée », « En retard »… se déduisent du solde et de l'échéance.
  if (type === "FACTURE" && statut && statut !== "Brouillon") {
    where.statut = "Validée";
    if (statut === "Payée") where.solde = { lte: 0 };
    else where.solde = { gt: 0 };
    if (statut === "En retard") where.dateEcheance = { lt: ctx.aujourdhui };
    if (statut === "À payer") where.dateEcheance = { gte: ctx.aujourdhui };
  } else if (statut) where.statut = statut;

  const [documents, total] = await Promise.all([
    ctx.base.document.findMany({
      where, include: { client: { select: { nom: true } } }, skip: (page - 1) * TAILLE, take: TAILLE,
      orderBy: [{ dateEmission: { sort: "desc", nulls: "first" } }, { numero: "desc" }, { createdAt: "desc" }],
    }),
    ctx.base.document.count({ where }),
  ]);
  const creation = type !== "AVOIR" && ctx.peut(permissionDocument(type));
  return (
    <>
      <EnTete titre={t.pluriel} sousTitre={type === "AVOIR" ? "Un avoir se crée depuis la facture à corriger." : undefined} actions={<>
        {type === "FACTURE" && ctx.peut("export") && <Link href="/export" className={boutonSecondaire}>Exporter</Link>}
        {creation && <Link href={`${chemin}/nouveau`} className={boutonPrincipal}>{type === "DEVIS" ? "Nouveau devis" : `Nouvelle ${t.nom.toLowerCase()}`}</Link>}
      </>} />
      <Carte>
        <form className="mb-3 flex flex-wrap items-center gap-2">
          <input name="q" defaultValue={q} placeholder="Numéro, client, objet…" aria-label="Rechercher" className={`${inputClass} mt-0! max-w-xs`} />
          <select name="statut" defaultValue={statut} aria-label="Statut" className={`${inputClass} mt-0! w-auto!`}>
            <option value="">Tous les statuts</option>
            {STATUTS[type].map((s) => <option key={s}>{s}</option>)}
          </select>
          <button className={boutonSecondaire}>Filtrer</button>
        </form>
        <TableDocuments documents={documents} aujourdhui={ctx.aujourdhui} devise={ctx.societe.devise} vide={q || statut ? "Aucun document ne correspond à ces filtres." : undefined} />
        <Pagination page={page} total={total} taille={TAILLE} lien={lien} />
      </Carte>
    </>
  );
}
