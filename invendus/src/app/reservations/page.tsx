import Link from "next/link";
import { annuler } from "@/app/actions";
import { Adresse } from "@/components/adresse";
import { BoutonAction } from "@/components/formulaire";
import { Badge, boutonPrincipal, boutonSecondaire, carteClass, EnTete } from "@/components/ui";
import { exigerUtilisateur } from "@/lib/contexte";
import { montant } from "@/lib/format";
import { STATUTS_RESERVATION } from "@/lib/listes";
import { reservationsClient } from "@/lib/paniers";
import { creneau, dateCourte, maintenant } from "@/lib/temps";

export const metadata = { title: "Mes paniers" };

export default async function MesPaniers() {
  const u = await exigerUtilisateur("/reservations");
  const toutes = await reservationsClient(u.id);
  const ref = maintenant();
  const actives = toutes.filter((r) => r.statut === "RESERVEE" && r.panier.retraitFin > ref);
  const passees = toutes.filter((r) => !actives.includes(r));
  return (
    <>
      <EnTete titre="Mes paniers" sousTitre="Montrez le code au commerce et payez sur place." />
      {actives.length === 0 && (
        <div className="py-8 text-center">
          <p className="mb-4 text-slate-700">Aucun panier à récupérer.</p>
          <Link href="/" className={boutonPrincipal}>Voir les paniers du jour</Link>
        </div>
      )}
      <ul className="grid gap-4 md:grid-cols-2">
        {actives.map((r) => {
          const c = r.panier.commerce;
          return (
            <li key={r.id} className={`${carteClass} space-y-3`}>
              <div className="rounded-xl bg-prune p-4 text-center text-white">
                <span className="text-sm">Code de retrait</span>
                <span className="block font-mono text-3xl font-bold tracking-[0.2em] text-abricot">{r.code}</span>
              </div>
              <div>
                <h2 className="text-lg font-bold">{c.nom}</h2>
                <p>{r.quantite} × {r.panier.titre}</p>
              </div>
              <p>{dateCourte(r.panier.retraitDebut, c.pays)}, <strong>{creneau(r.panier.retraitDebut, r.panier.retraitFin, c.pays)}</strong><br />À payer sur place : <strong>{montant(r.total, c.pays)}</strong></p>
              <Adresse c={c} />
              {r.panier.retraitDebut > ref
                ? <BoutonAction action={annuler.bind(null, r.id)} className={boutonSecondaire} confirmation="Annuler cette réservation ?">Annuler la réservation</BoutonAction>
                : <p className="text-sm text-slate-600">Le retrait a commencé. Un empêchement ? Appelez le commerce.</p>}
            </li>
          );
        })}
      </ul>
      {passees.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-lg font-bold text-prune">Historique</h2>
          <ul className="divide-y divide-slate-200">
            {passees.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span>{r.panier.commerce.nom}, {dateCourte(r.panier.retraitDebut, r.panier.commerce.pays)} · {montant(r.total, r.panier.commerce.pays)}</span>
                <Badge>{r.statut === "RESERVEE" ? "Créneau terminé" : STATUTS_RESERVATION[r.statut]}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
