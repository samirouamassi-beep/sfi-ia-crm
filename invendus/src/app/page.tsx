import Link from "next/link";
import { AutourDeMoi } from "@/components/position";
import { Prix } from "@/components/prix";
import { boutonPrincipal, inputClass, lienClass } from "@/components/ui";
import { formatDistance, lirePosition } from "@/lib/format";
import { PAYS, TYPES_COMMERCE, type Pays } from "@/lib/listes";
import { offresDuMoment, villesActives } from "@/lib/paniers";
import { creneau, dateCourte, maintenant } from "@/lib/temps";

export default async function Accueil({ searchParams }: PageProps<"/">) {
  const q = await searchParams;
  const ville = typeof q.ville === "string" ? q.ville : "";
  const type = typeof q.type === "string" ? q.type : "";
  const position = lirePosition(q.lat, q.lng);
  const [offres, villes] = await Promise.all([offresDuMoment({ ville, type, position }), villesActives()]);
  const filtre = Boolean(ville || type || position);
  const auj = maintenant();
  return (
    <>
      <h1 className="max-w-2xl text-3xl font-bold leading-tight text-prune sm:text-4xl">Les invendus du jour, à prix réduit, près de chez vous</h1>
      <p className="mt-2 max-w-2xl text-slate-700">Réservez un panier, passez le chercher à l&apos;heure indiquée et payez sur place.</p>

      <div className="my-6 grid items-start gap-3 rounded-2xl bg-brume p-4 sm:grid-cols-[1fr_auto]">
        <form className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          {position && <><input type="hidden" name="lat" value={position.lat} /><input type="hidden" name="lng" value={position.lng} /></>}
          <label className="text-sm font-medium">Ville
            <select name="ville" defaultValue={ville} className={inputClass}>
              <option value="">Toutes</option>
              {(Object.keys(PAYS) as Pays[]).map((p) => {
                const v = villes.filter((x) => x.pays === p);
                return v.length > 0 && <optgroup key={p} label={PAYS[p].nom}>{v.map((x) => <option key={x.ville}>{x.ville}</option>)}</optgroup>;
              })}
            </select>
          </label>
          <label className="text-sm font-medium">Commerce
            <select name="type" defaultValue={type} className={inputClass}>
              <option value="">Tous</option>
              {TYPES_COMMERCE.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <button className={boutonPrincipal}>Filtrer</button>
        </form>
        <div className="sm:pt-6"><AutourDeMoi /></div>
        {filtre && <p className="text-sm">{position && "Offres triées par distance. "}<Link href="/" className={lienClass}>Effacer les filtres</Link></p>}
      </div>

      {offres.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-lg font-semibold text-prune">{filtre ? "Aucun panier ne correspond à ces filtres" : "Aucun panier disponible pour le moment"}</p>
          <p className="mt-1 text-slate-600">Les commerces publient surtout en fin de journée. Revenez un peu plus tard.</p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {offres.map((p) => (
            <li key={p.id}>
              <Link href={`/paniers/${p.id}`} className="flex h-full flex-col rounded-2xl border border-slate-200 p-4 hover:border-prune focus-visible:outline-2 focus-visible:outline-prune">
                <span className="text-sm text-slate-600">{p.commerce.type} · {p.commerce.ville}{p.distance !== null && ` · ${formatDistance(p.distance)}`}</span>
                <span className="mt-1 text-lg font-bold">{p.commerce.nom}</span>
                <span className="text-slate-700">{p.titre}</span>
                <span className="mt-3"><Prix initial={p.prixInitial} prix={p.prix} pays={p.commerce.pays} /></span>
                <span className="mt-auto flex justify-between gap-2 pt-4 text-sm">
                  <span>{dateCourte(p.retraitDebut, p.commerce.pays) !== dateCourte(auj, p.commerce.pays) && `${dateCourte(p.retraitDebut, p.commerce.pays)}, `}{creneau(p.retraitDebut, p.retraitFin, p.commerce.pays)}</span>
                  <span className={p.restant <= 2 ? "font-semibold text-red-800" : "text-slate-600"}>{p.restant} restant{p.restant > 1 && "s"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
