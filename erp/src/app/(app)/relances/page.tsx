import Link from "next/link";
import { relancer } from "@/app/actions/ventes";
import { BoutonAction } from "@/components/formulaire";
import { boutonSecondaire, Carte, droite, EnTete, Kpi, lienClass, tdClass, thClass, Vide } from "@/components/ui";
import { centimes } from "@/lib/calculs";
import { contexte } from "@/lib/contexte";
import { ecartJours, formatDate } from "@/lib/dates";
import { formatMontant } from "@/lib/format";

export const metadata = { title: "Relances" };

const TRANCHES = [["1 à 30 jours", 1, 30], ["31 à 60 jours", 31, 60], ["61 à 90 jours", 61, 90], ["Plus de 90 jours", 91, Infinity]] as const;
const OBJETS = ["Rappel de paiement", "Deuxième relance", "Dernière relance avant mise en demeure"];
const TEXTES = [
  "Sauf erreur de notre part, la facture ci-dessous reste impayée. Il s'agit peut-être d'un oubli : merci de procéder à son règlement.",
  "Malgré notre précédent rappel, la facture ci-dessous reste impayée. Merci de la régler sous 8 jours.",
  "Malgré nos relances, la facture ci-dessous reste impayée. Sans règlement sous 8 jours, nous engagerons une mise en demeure.",
];

export default async function Page() {
  const ctx = await contexte();
  const factures = await ctx.base.document.findMany({
    where: { type: "FACTURE", statut: "Validée", solde: { gt: 0 }, dateEcheance: { lt: ctx.aujourdhui } },
    include: { client: true, relances: { orderBy: { createdAt: "desc" } } },
    orderBy: { dateEcheance: "asc" },
  });
  const m = (c: number) => formatMontant(c, ctx.societe.devise);
  const lignes = factures.map((f) => ({ f, retard: ecartJours(ctx.aujourdhui, f.dateEcheance!), solde: centimes(f.solde) }));
  const email = (l: (typeof lignes)[number]) => {
    const n = Math.min(2, l.f.relances.length);
    const corps = `Bonjour,\n\n${TEXTES[n]}\n\nFacture ${l.f.numero} du ${formatDate(l.f.dateEmission)}\nÉchéance : ${formatDate(l.f.dateEcheance)}\nReste dû : ${m(l.solde)}\n\nCordialement,\n${ctx.utilisateur.nom}\n${ctx.societe.nom}`;
    return `mailto:${encodeURIComponent(l.f.client.email ?? "")}?subject=${encodeURIComponent(`${OBJETS[n]} : facture ${l.f.numero}`)}&body=${encodeURIComponent(corps)}`;
  };
  return (
    <>
      <EnTete titre="Relances" sousTitre="Factures échues et non soldées, de la plus ancienne à la plus récente" />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TRANCHES.map(([nom, min, max]) => {
          const x = lignes.filter((l) => l.retard >= min && l.retard <= max);
          return <Kpi key={nom} label={nom} valeur={m(x.reduce((s, l) => s + l.solde, 0))} detail={`${x.length} facture${x.length > 1 ? "s" : ""}`} />;
        })}
      </div>
      <Carte>
        {lignes.length === 0 ? <Vide>Aucune facture en retard.</Vide> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-200"><th className={thClass}>Facture</th><th className={thClass}>Client</th><th className={thClass}>Échéance</th><th className={`${thClass} text-right!`}>Reste dû</th><th className={thClass}>Dernière relance</th>{ctx.peut("factures") && <th className={thClass}>Relancer</th>}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {lignes.map((l) => (
                  <tr key={l.f.id}>
                    <td className={tdClass}><Link href={`/documents/${l.f.id}`} className={`${lienClass} whitespace-nowrap`}>{l.f.numero}</Link></td>
                    <td className={tdClass}>{l.f.client.nom}</td>
                    <td className={`${tdClass} whitespace-nowrap`}>{formatDate(l.f.dateEcheance)}<div className="text-xs text-red-700">{l.retard} jour{l.retard > 1 ? "s" : ""} de retard</div></td>
                    <td className={`${tdClass} ${droite}`}>{m(l.solde)}</td>
                    <td className={tdClass}>{l.f.relances[0] ? `Niveau ${l.f.relances[0].niveau}, ${formatDate(l.f.relances[0].date)}` : "Aucune"}</td>
                    {ctx.peut("factures") && <td className={tdClass}><div className="flex flex-wrap items-center gap-3">
                      <a href={email(l)} className={`${lienClass} whitespace-nowrap`}>Préparer l&apos;email</a>
                      <BoutonAction action={relancer.bind(null, l.f.id)} className={`${boutonSecondaire} px-2.5! py-1! whitespace-nowrap`}>Noter la relance</BoutonAction>
                    </div></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500">« Préparer l&apos;email » ouvre votre messagerie avec un texte adapté au niveau de relance. Après l&apos;envoi, notez la relance pour en garder la trace.</p>
      </Carte>
    </>
  );
}
