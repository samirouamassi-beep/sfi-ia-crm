import Link from "next/link";
import { notFound } from "next/navigation";
import { TableDocuments } from "@/components/table-documents";
import { boutonPrincipal, boutonSecondaire, Carte, EnTete, Kpi } from "@/components/ui";
import { centimes } from "@/lib/calculs";
import { contexte } from "@/lib/contexte";
import { formatMontant } from "@/lib/format";
import { PAYS_CLIENT } from "@/lib/listes";

export const metadata = { title: "Client" };

export default async function Page({ params }: PageProps<"/clients/[id]">) {
  const ctx = await contexte();
  const { id } = await params;
  const c = await ctx.base.client.findFirst({ where: { id } });
  if (!c) notFound();
  const facture = { clientId: id, type: "FACTURE", statut: "Validée" };
  const [documents, factures, avoirs, retard] = await Promise.all([
    ctx.base.document.findMany({ where: { clientId: id }, include: { client: { select: { nom: true } } }, orderBy: { createdAt: "desc" }, take: 30 }),
    ctx.base.document.aggregate({ where: facture, _sum: { totalHt: true, solde: true } }),
    ctx.base.document.aggregate({ where: { clientId: id, type: "AVOIR", statut: "Validé" }, _sum: { totalHt: true } }),
    ctx.base.document.aggregate({ where: { ...facture, solde: { gt: 0 }, dateEcheance: { lt: ctx.aujourdhui } }, _sum: { solde: true } }),
  ]);
  const m = (v: number) => formatMontant(v, ctx.societe.devise);
  const infos: [string, string | null | undefined][] = [
    ["Adresse", [c.adresse, [c.codePostal, c.ville].filter(Boolean).join(" "), PAYS_CLIENT[c.pays]].filter(Boolean).join(", ")],
    ["Contact", c.contact], ["Email", c.email], ["Téléphone", c.telephone], ["ICE", c.ice], ["Identifiant fiscal", c.identifiantFiscal],
    ["SIREN", c.siren], ["TVA intracommunautaire", c.tvaIntra], ["Délai de paiement", `${c.delaiPaiement ?? ctx.societe.delaiPaiement} jours`], ["Notes", c.notes],
  ];
  return (
    <>
      <EnTete titre={c.nom} sousTitre={c.actif ? c.type : `${c.type}, archivé`} actions={<>
        {ctx.peut("tiers") && <Link href={`/clients/${id}/modifier`} className={boutonSecondaire}>Modifier</Link>}
        {ctx.peut("factures") && <Link href={`/ventes/factures/nouveau?client=${id}`} className={boutonSecondaire}>Nouvelle facture</Link>}
        {ctx.peut("ventes") && <Link href={`/ventes/devis/nouveau?client=${id}`} className={boutonPrincipal}>Nouveau devis</Link>}
      </>} />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Kpi label="Facturé HT, net des avoirs" valeur={m(centimes(factures._sum.totalHt ?? 0) - centimes(avoirs._sum.totalHt ?? 0))} />
        <Kpi label="Reste dû TTC" valeur={m(centimes(factures._sum.solde ?? 0))} />
        <Kpi label="Dont en retard" valeur={m(centimes(retard._sum.solde ?? 0))} />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Carte titre="Coordonnées">
          <dl className="space-y-2 text-sm">
            {infos.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd className="whitespace-pre-line break-words">{v}</dd></div>)}
          </dl>
        </Carte>
        <Carte titre="Derniers documents" className="lg:col-span-2"><TableDocuments documents={documents} aujourdhui={ctx.aujourdhui} devise={ctx.societe.devise} avecType sansClient /></Carte>
      </div>
    </>
  );
}
