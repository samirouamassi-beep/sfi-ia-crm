import { redirect } from "next/navigation";
import { publier } from "@/app/actions";
import { Formulaire } from "@/components/formulaire";
import { Champ, EnTete, inputClass } from "@/components/ui";
import { exigerUtilisateur } from "@/lib/contexte";
import { infosPays } from "@/lib/listes";
import { dernierPanier } from "@/lib/paniers";
import { heure } from "@/lib/temps";
import { saisieMontant } from "@/lib/vues";

export const metadata = { title: "Publier un panier" };

export default async function Nouveau() {
  const u = await exigerUtilisateur("/commerce/nouveau");
  const c = u.commerce;
  if (c?.statut !== "VALIDE") redirect("/commerce");
  const d = await dernierPanier(c.id);
  const devise = infosPays(c.pays).devise === "MAD" ? "DH" : "€";
  return (
    <div className="mx-auto max-w-lg">
      <EnTete titre="Publier un panier" sousTitre={d ? "Repris de votre dernière offre : ajustez et publiez." : "En vente dès la publication, jusqu'à la fin du retrait."} />
      <Formulaire action={publier} bouton="Publier maintenant">
        <Champ label="Titre"><input name="titre" required maxLength={80} defaultValue={d?.titre ?? "Panier surprise"} className={inputClass} /></Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ label={`Valeur habituelle (${devise})`}><input name="prixInitial" inputMode="decimal" required defaultValue={saisieMontant(d?.prixInitial)} className={inputClass} /></Champ>
          <Champ label={`Prix de vente (${devise})`}><input name="prix" inputMode="decimal" required defaultValue={saisieMontant(d?.prix)} className={inputClass} /></Champ>
        </div>
        <Champ label="Nombre de paniers"><input name="quantite" type="number" min={1} max={100} required defaultValue={d?.quantite ?? 3} className={inputClass} /></Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Retrait à partir de"><input name="debut" type="time" required defaultValue={d ? heure(d.retraitDebut, c.pays) : "18:30"} className={inputClass} /></Champ>
          <Champ label="Jusqu'à"><input name="fin" type="time" required defaultValue={d ? heure(d.retraitFin, c.pays) : "19:30"} className={inputClass} /></Champ>
        </div>
        <Champ label="Contenu possible (facultatif)"><textarea name="description" rows={3} maxLength={500} defaultValue={d?.description ?? ""} className={`${inputClass} h-auto py-2`} /></Champ>
        <Champ label="Allergènes (recommandé)" aide="Exemple : gluten, lait, œufs, fruits à coque."><textarea name="allergenes" rows={2} maxLength={500} defaultValue={d?.allergenes ?? ""} className={`${inputClass} h-auto py-2`} /></Champ>
        <p className="text-sm text-slate-600">Ne proposez que des produits encore propres à la consommation et conservés dans les règles.</p>
      </Formulaire>
    </div>
  );
}
