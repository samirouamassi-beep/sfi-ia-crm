import { router } from "expo-router";
import type { ModelePanier, Tableau } from "../../../../src/lib/api-types";
import { Attente, Bouton, Champ, Ecran, Erreur, Texte } from "../../composants/ui";
import { api } from "../../lib/api";
import { useChargement } from "../../lib/chargement";
import { useFormulaire } from "../../lib/formulaire";

/** « 18h30 », « 1830 » ou « 9:00 » → « 18:30 », « 09:00 ». Le clavier numérique n'a pas toujours « : ». */
const heure = (t: string) => {
  const m = /^(\d{1,2})\s*[:hH.]?\s*(\d{2})?$/.exec(t.trim());
  return m ? `${m[1].padStart(2, "0")}:${m[2] ?? "00"}` : t;
};

export default function Publier() {
  const { donnees, erreur } = useChargement<Tableau>("commerce");
  if (!donnees) return <Ecran>{erreur ? <Erreur>{erreur}</Erreur> : <Attente />}</Ecran>;
  return <Saisie modele={donnees.modele} />;
}
function Saisie({ modele }: { modele: ModelePanier }) {
  const { devise, ...initial } = modele;
  const { lier, envoyer, erreur } = useFormulaire(initial, async (v) => {
    await api("paniers", "POST", { ...v, debut: heure(v.debut), fin: heure(v.fin) });
    router.dismissTo("/commerce");
  });
  return (
    <Ecran>
      <Champ label="Titre" {...lier("titre")} maxLength={80} />
      <Champ label={`Valeur habituelle (${devise})`} {...lier("prixInitial")} keyboardType="decimal-pad" />
      <Champ label={`Prix de vente (${devise})`} {...lier("prix")} keyboardType="decimal-pad" />
      <Champ label="Nombre de paniers" {...lier("quantite")} keyboardType="number-pad" />
      <Champ label="Retrait à partir de" {...lier("debut")} keyboardType="numbers-and-punctuation" placeholder="18:30" />
      <Champ label="Jusqu'à" {...lier("fin")} keyboardType="numbers-and-punctuation" placeholder="19:30" />
      <Champ label="Contenu possible (facultatif)" {...lier("description")} multiline maxLength={500} />
      <Champ label="Allergènes (recommandé)" aide="Exemple : gluten, lait, œufs, fruits à coque." {...lier("allergenes")} multiline maxLength={500} />
      <Texte doux>Ne proposez que des produits encore propres à la consommation et conservés dans les règles.</Texte>
      <Erreur>{erreur}</Erreur>
      <Bouton onPress={envoyer}>Publier maintenant</Bouton>
    </Ecran>
  );
}
