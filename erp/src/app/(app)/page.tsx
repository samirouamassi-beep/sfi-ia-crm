import Link from "next/link";
import { GraphiqueCa } from "@/components/graphique-ca";
import { TableDocuments } from "@/components/table-documents";
import { Carte, EnTete, Kpi, lienClass } from "@/components/ui";
import { centimes } from "@/lib/calculs";
import { contexte } from "@/lib/contexte";
import { formatMontant } from "@/lib/format";
import { caMensuel } from "@/lib/tableau-de-bord";
import { mentionsManquantes } from "@/lib/ventes";

export const metadata = { title: "Tableau de bord" };

export default async function Page() {
  const ctx = await contexte();
  const { base, societe, aujourdhui: a } = ctx;
  const debutMois = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), 1));
  const due = { type: "FACTURE", statut: "Validée", solde: { gt: 0 } };
  const inclure = { client: { select: { nom: true } } };
  const [mois, encaisse, reste, retard, devis, nbRetard, aRelancer, enAttente] = await Promise.all([
    caMensuel(base, ctx.societeId, a),
    base.reglement.aggregate({ where: { date: { gte: debutMois } }, _sum: { montant: true } }),
    base.document.aggregate({ where: due, _sum: { solde: true }, _count: true }),
    base.document.aggregate({ where: { ...due, dateEcheance: { lt: a } }, _sum: { solde: true } }),
    base.document.aggregate({ where: { type: "DEVIS", statut: "Envoyé" }, _sum: { totalHt: true }, _count: true }),
    base.document.count({ where: { ...due, dateEcheance: { lt: a } } }),
    base.document.findMany({ where: { ...due, dateEcheance: { lt: a } }, include: inclure, orderBy: { dateEcheance: "asc" }, take: 5 }),
    base.document.findMany({ where: { type: "DEVIS", statut: "Envoyé" }, include: inclure, orderBy: { dateEcheance: "asc" }, take: 5 }),
  ]);
  const m = (c: number) => formatMontant(c, societe.devise, 0);
  const nb = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;
  // Client fictif complet : seules les mentions de la société elle-même ressortent.
  const manquantes = ctx.peut("parametres") ? mentionsManquantes(societe, { type: "Particulier", adresse: "-", ville: "-" } as Parameters<typeof mentionsManquantes>[1]) : [];
  const nomMois = (d: Date, month: "short" | "long") => new Intl.DateTimeFormat("fr-FR", { month, timeZone: "UTC", ...(month === "long" && { year: "numeric" }) }).format(d);
  return (
    <>
      <EnTete titre="Tableau de bord" sousTitre={societe.nom} />
      {manquantes.length > 0 && (
        <p className="mb-4 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">Avant de valider une facture, complétez : {manquantes.join(", ")}. <Link href="/parametres" className="font-medium underline">Ouvrir les réglages</Link></p>
      )}
      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Facturé HT ce mois-ci" valeur={m(mois[11].ht)} detail={`${m(mois[10].ht)} le mois dernier`} />
        <Kpi label="Encaissé ce mois-ci" valeur={m(centimes(encaisse._sum.montant ?? 0))} />
        <Kpi label="Reste à encaisser TTC" valeur={m(centimes(reste._sum.solde ?? 0))} detail={`dont ${m(centimes(retard._sum.solde ?? 0))} en retard (${nb(nbRetard, "facture")})`} href="/relances" />
        <Kpi label="Devis en attente HT" valeur={m(centimes(devis._sum.totalHt ?? 0))} detail={`${devis._count} devis`} href="/ventes/devis?statut=Envoy%C3%A9" />
      </div>
      <Carte titre="Chiffre d'affaires HT facturé, net des avoirs" className="mb-4">
        <GraphiqueCa devise={societe.devise} donnees={mois.map((x) => ({ court: nomMois(x.mois, "short"), long: nomMois(x.mois, "long"), ht: x.ht }))} />
      </Carte>
      <div className="grid gap-4">
        <Carte titre="Factures en retard" action={<Link href="/relances" className={`text-sm ${lienClass}`}>Toutes les relances</Link>}><TableDocuments documents={aRelancer} aujourdhui={a} devise={societe.devise} vide="Aucune facture en retard." /></Carte>
        <Carte titre="Devis en attente de réponse" action={<Link href="/ventes/devis" className={`text-sm ${lienClass}`}>Tous les devis</Link>}><TableDocuments documents={enAttente} aujourdhui={a} devise={societe.devise} vide="Aucun devis en attente." /></Carte>
      </div>
    </>
  );
}
