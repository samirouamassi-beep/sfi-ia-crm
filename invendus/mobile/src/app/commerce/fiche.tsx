import { router } from "expo-router";
import { Text } from "react-native";
import { Bouton, Champ, Ecran, Erreur, Puces, tenter, Texte } from "../../composants/ui";
import { api } from "../../lib/api";
import { useFormulaire } from "../../lib/formulaire";
import { lirePosition } from "../../lib/position";
import { useSession } from "../../lib/session";

const TYPES = ["Boulangerie", "Pâtisserie", "Restaurant", "Traiteur", "Café", "Épicerie", "Hôtel"].map((v) => ({ v, t: v }));
const PAYS = [{ v: "FR", t: "France" }, { v: "MA", t: "Maroc" }];
const label = { fontSize: 15, fontWeight: "600" } as const;

export default function Fiche() {
  const { moi, actualiser } = useSession();
  const c = moi?.commerce;
  const f = useFormulaire(
    { nom: c?.nom ?? "", type: c?.type ?? "", pays: c?.pays ?? "", identifiant: c?.identifiant ?? "", adresse: c?.adresse ?? "", codePostal: c?.codePostal ?? "", ville: c?.ville ?? "", telephone: c?.telephone ?? moi?.telephone ?? "", latitude: c?.latitude ?? "", longitude: c?.longitude ?? "" },
    async (v) => { await api("commerce", "PUT", v); await actualiser(); router.dismissTo("/commerce"); },
  );
  const { v, lier, modifier } = f;
  return (
    <Ecran>
      <Texte doux>{c ? "Changer le nom ou l'identifiant impose une nouvelle vérification." : "Nous vérifions chaque commerce avant sa première publication."}</Texte>
      <Champ label="Nom du commerce" {...lier("nom")} maxLength={120} />
      <Text style={label}>Type</Text>
      <Puces label="Type" options={TYPES} valeur={v.type} choisir={modifier("type")} />
      {!c && <><Text style={label}>Pays</Text><Puces label="Pays" options={PAYS} valeur={v.pays} choisir={modifier("pays")} /></>}
      <Champ label={v.pays === "MA" ? "ICE (15 chiffres)" : v.pays === "FR" ? "SIRET (14 chiffres)" : "SIRET ou ICE"} {...lier("identifiant")} keyboardType="number-pad" />
      <Champ label="Adresse" {...lier("adresse")} maxLength={200} />
      <Champ label="Code postal" {...lier("codePostal")} keyboardType="number-pad" maxLength={10} />
      <Champ label="Ville" {...lier("ville")} maxLength={80} />
      <Champ label="Téléphone du commerce" aide="Visible par les clients." {...lier("telephone")} keyboardType="phone-pad" />
      <Texte doux>{v.latitude ? "Position enregistrée : les clients voient la distance." : "Une fois sur place, enregistrez la position de votre commerce pour afficher sa distance aux clients."}</Texte>
      <Bouton secondaire onPress={() => tenter(async () => { const p = await lirePosition(); f.setV((a) => ({ ...a, latitude: String(p.lat), longitude: String(p.lng) })); })}>
        {v.latitude ? "Relever à nouveau la position" : "Je suis au commerce"}
      </Bouton>
      <Erreur>{f.erreur}</Erreur>
      <Bouton onPress={f.envoyer}>Enregistrer</Bouton>
    </Ecran>
  );
}
