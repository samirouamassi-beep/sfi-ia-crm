import Link from "next/link";
import { centimes, statutFacture } from "@/lib/calculs";
import { formatDate } from "@/lib/dates";
import { formatMontant } from "@/lib/format";
import { TYPES_DOCUMENT, type TypeDocument } from "@/lib/listes";
import { Badge, droite, lienClass, tdClass, thClass, Vide } from "./ui";

type Dec = { toString(): string };
export type LigneListe = {
  id: string; type: string; statut: string; numero: string | null; acompte: boolean; objet: string | null;
  dateEmission: Date | null; dateEcheance: Date | null; totalHt: Dec; totalTtc: Dec; solde: Dec; client: { nom: string };
};
export function statutAffiche(d: Pick<LigneListe, "type" | "statut" | "solde" | "totalTtc" | "dateEcheance">, aujourdhui: Date): string {
  if (d.type === "FACTURE") return statutFacture({ ...d, solde: centimes(d.solde), totalTtc: centimes(d.totalTtc) }, aujourdhui);
  if (d.type === "DEVIS" && d.statut === "Envoyé" && d.dateEcheance && d.dateEcheance < aujourdhui) return "Expiré";
  return d.statut;
}
export function TableDocuments({ documents, aujourdhui, devise, avecType, sansClient, vide = "Aucun document." }: { documents: LigneListe[]; aujourdhui: Date; devise: string; avecType?: boolean; sansClient?: boolean; vide?: React.ReactNode }) {
  if (!documents.length) return <Vide>{vide}</Vide>;
  const facture = documents.some((d) => d.type === "FACTURE");
  const echeance = facture ? "Échéance" : documents.some((d) => d.type === "DEVIS") ? "Validité" : null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-slate-200">
          <th className={thClass}>Numéro</th>{!sansClient && <th className={thClass}>Client</th>}<th className={thClass}>Date</th>
          {echeance && <th className={thClass}>{echeance}</th>}<th className={thClass}>Statut</th>
          <th className={`${thClass} text-right!`}>Total HT</th><th className={`${thClass} text-right!`}>Total TTC</th>{facture && <th className={`${thClass} text-right!`}>Reste dû</th>}
        </tr></thead>
        <tbody className="divide-y divide-slate-100">
          {documents.map((d) => (
            <tr key={d.id}>
              <td className={tdClass}>
                <Link href={`/documents/${d.id}`} className={`${lienClass} whitespace-nowrap`}>{d.numero ?? `${avecType ? TYPES_DOCUMENT[d.type as TypeDocument].nom + " en brouillon" : "Brouillon"}`}</Link>
                {(d.acompte || d.objet) && <div className="max-w-56 truncate text-xs text-slate-500">{d.acompte ? "Acompte" : d.objet}</div>}
              </td>
              {!sansClient && <td className={tdClass}>{d.client.nom}</td>}
              <td className={`${tdClass} whitespace-nowrap`}>{formatDate(d.dateEmission)}</td>
              {echeance && <td className={`${tdClass} whitespace-nowrap`}>{formatDate(d.dateEcheance)}</td>}
              <td className={tdClass}><Badge>{statutAffiche(d, aujourdhui)}</Badge></td>
              <td className={`${tdClass} ${droite}`}>{formatMontant(centimes(d.totalHt), devise)}</td>
              <td className={`${tdClass} ${droite}`}>{formatMontant(centimes(d.totalTtc), devise)}</td>
              {facture && <td className={`${tdClass} ${droite}`}>{d.type === "FACTURE" && d.numero ? formatMontant(centimes(d.solde), devise) : "–"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
