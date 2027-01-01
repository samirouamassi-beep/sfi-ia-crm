import Link from "next/link";
import { redirect } from "next/navigation";
import { annuler, cloturer, retirer } from "@/app/actions";
import { BoutonAction } from "@/components/formulaire";
import { Prix } from "@/components/prix";
import { Badge, boutonPrincipal, boutonSecondaire, carteClass, EnTete, lienClass } from "@/components/ui";
import { exigerUtilisateur } from "@/lib/contexte";
import { montant } from "@/lib/format";
import { STATUTS_RESERVATION } from "@/lib/listes";
import { tableauCommerce } from "@/lib/paniers";
import { creneau, dateCourte, maintenant } from "@/lib/temps";

export const metadata = { title: "Mon commerce" };

export default async function MonCommerce() {
  const u = await exigerUtilisateur("/commerce");
  const c = u.commerce;
  if (!c) redirect("/commerce/profil");
  const ref = maintenant();
  const t = await tableauCommerce(c, ref);
  const valide = c.statut === "VALIDE";
  return (
    <>
      <EnTete
        titre={c.nom}
        sousTitre={<Link href="/commerce/profil" className={lienClass}>Modifier la fiche</Link>}
        action={valide && <Link href="/commerce/nouveau" className={boutonPrincipal}>Publier un panier</Link>}
      />
      {c.statut === "EN_ATTENTE" && <p className="mb-6 rounded-xl bg-abricot p-4 text-prune-fonce"><strong>Fiche en cours de vérification.</strong> Vous pourrez publier dès qu&apos;elle sera validée.</p>}
      {c.statut === "SUSPENDU" && <p className="mb-6 rounded-xl bg-red-50 p-4 text-red-900"><strong>Commerce suspendu.</strong> Vos offres ne sont plus visibles et vous ne pouvez pas publier.</p>}

      <dl className="mb-8 grid grid-cols-3 divide-x divide-slate-300 rounded-2xl bg-brume py-4 text-center">
        {[["Paniers sauvés", t.sauves], ["Encaissé", montant(t.recettes, c.pays)], ["Non récupérés", t.absents]].map(([l, v]) => (
          <div key={l} className="flex flex-col-reverse px-2"><dt className="text-sm text-slate-700">{l}</dt><dd className="text-xl font-bold text-prune sm:text-2xl">{v}</dd></div>
        ))}
        <div className="col-span-3 mt-2 border-0 text-sm text-slate-600">Depuis le début du mois</div>
      </dl>

      {t.paniers.length === 0 && valide && <p className="py-8 text-center text-slate-700">Aucune offre en cours. Publiez vos invendus du jour en moins d&apos;une minute.</p>}
      <div className="space-y-5">
        {t.paniers.map((p) => {
          const termine = p.retraitFin <= ref;
          return (
            <section key={p.id} className={carteClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{p.titre}</h2>
                  <p className="text-slate-700">{dateCourte(p.retraitDebut, c.pays)}, {creneau(p.retraitDebut, p.retraitFin, c.pays)}</p>
                  <p className="mt-2"><Prix initial={p.prixInitial} prix={p.prix} pays={c.pays} /></p>
                </div>
                <div className="space-y-2 sm:text-right">
                  <p>{termine ? "Créneau terminé, réservations à clôturer" : p.statut === "RETIRE" ? "Vente arrêtée" : <><strong>{p.restant}</strong> sur {p.quantite} encore en vente</>}</p>
                  {!termine && p.statut === "PUBLIE" && p.restant > 0 && (
                    <BoutonAction action={retirer.bind(null, p.id)} className={boutonSecondaire} confirmation="Arrêter la vente ? Les réservations déjà prises restent à honorer.">Arrêter la vente</BoutonAction>
                  )}
                </div>
              </div>
              {p.reservations.length > 0 && (
                <ul className="mt-4 divide-y divide-slate-200 border-t border-slate-200">
                  {p.reservations.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <span className="font-mono text-lg font-bold tracking-wider text-prune">{r.code}</span>
                        <span className="ml-3">{r.quantite} panier{r.quantite > 1 && "s"}, {montant(r.total, c.pays)}</span>
                        <p className="text-sm text-slate-600">{r.client.nom} · <a href={`tel:${r.client.telephone}`} className="underline">{r.client.telephone}</a></p>
                      </div>
                      {r.statut === "RESERVEE" ? (
                        <div className="flex flex-wrap gap-2">
                          <BoutonAction action={cloturer.bind(null, r.id, "RECUPEREE")} className={boutonPrincipal}>Remis et payé</BoutonAction>
                          {termine
                            ? <BoutonAction action={cloturer.bind(null, r.id, "ABSENT")} className={boutonSecondaire} confirmation="Confirmer que le client n'est pas venu ?">Pas venu</BoutonAction>
                            : <BoutonAction action={annuler.bind(null, r.id)} className={boutonSecondaire} confirmation="Annuler cette réservation ? Le client n'est pas prévenu automatiquement : appelez-le.">Annuler</BoutonAction>}
                        </div>
                      ) : <Badge>{STATUTS_RESERVATION[r.statut]}</Badge>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
