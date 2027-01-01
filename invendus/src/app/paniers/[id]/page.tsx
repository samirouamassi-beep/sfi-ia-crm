import Link from "next/link";
import { notFound } from "next/navigation";
import { reserver } from "@/app/actions";
import { Adresse } from "@/components/adresse";
import { Formulaire } from "@/components/formulaire";
import { Prix } from "@/components/prix";
import { boutonPrincipal, carteClass, Champ, inputClass, lienClass } from "@/components/ui";
import { utilisateurCourant } from "@/lib/contexte";
import { MAX_PAR_CLIENT } from "@/lib/listes";
import { lirePanier } from "@/lib/paniers";
import { creneau, dateCourte, maintenant } from "@/lib/temps";
import { estDisponible } from "@/lib/vues";

export const metadata = { title: "Panier" };

export default async function PagePanier({ params }: PageProps<"/paniers/[id]">) {
  const { id } = await params;
  const [p, u] = await Promise.all([lirePanier(id), utilisateurCourant()]);
  if (!p) notFound();
  const c = p.commerce;
  const disponible = estDisponible(p, maintenant());
  const choix = Array.from({ length: Math.min(MAX_PAR_CLIENT, p.restant) }, (_, i) => i + 1);
  return (
    <>
      <Link href="/" className={lienClass}>Tous les paniers</Link>
      <div className="mt-4 grid items-start gap-6 md:grid-cols-[1fr_20rem]">
        <div className="space-y-5">
          <div>
            <p className="text-slate-600">{c.type}</p>
            <h1 className="text-3xl font-bold text-prune">{c.nom}</h1>
            <p className="mt-1 text-lg">{p.titre}</p>
          </div>
          {p.description && <p className="whitespace-pre-line text-slate-700">{p.description}</p>}
          <div>
            <h2 className="font-semibold">Allergènes</h2>
            <p className="whitespace-pre-line text-slate-700">{p.allergenes ?? "Non précisés par le commerce. En cas d'allergie, appelez avant de réserver."}</p>
          </div>
          <div>
            <h2 className="font-semibold">Où récupérer le panier</h2>
            <Adresse c={c} />
          </div>
        </div>
        <div className={`${carteClass} space-y-4`}>
          <Prix initial={p.prixInitial} prix={p.prix} pays={c.pays} />
          <p>Retrait {dateCourte(p.retraitDebut, c.pays)}<br /><strong className="text-lg">{creneau(p.retraitDebut, p.retraitFin, c.pays)}</strong></p>
          {!disponible ? (
            <p className="rounded-lg bg-brume p-3 font-medium">Cette offre n&apos;est plus disponible.</p>
          ) : u ? (
            <Formulaire action={reserver.bind(null, p.id)} bouton="Réserver">
              <Champ label="Nombre de paniers"><select name="quantite" className={inputClass}>{choix.map((n) => <option key={n}>{n}</option>)}</select></Champ>
              <p className="text-sm text-slate-600">Vous payez au commerce. Annulation gratuite jusqu&apos;au début du retrait. Le commerce verra votre nom et votre téléphone.</p>
            </Formulaire>
          ) : (
            <Link href={`/connexion?suite=/paniers/${p.id}`} className={`${boutonPrincipal} w-full`}>Se connecter pour réserver</Link>
          )}
        </div>
      </div>
    </>
  );
}
