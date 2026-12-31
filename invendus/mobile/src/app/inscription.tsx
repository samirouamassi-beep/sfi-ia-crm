import { router } from "expo-router";
import { Bouton, Champ, Ecran, Erreur, Lien } from "../composants/ui";
import { useFormulaire } from "../lib/formulaire";
import { revenir } from "../lib/navigation";
import { useSession } from "../lib/session";

export default function Inscription() {
  const { ouvrir } = useSession();
  const f = useFormulaire({ nom: "", email: "", telephone: "", motDePasse: "" }, async (v) => { await ouvrir("inscription", v); revenir(); });
  return (
    <Ecran>
      <Champ label="Nom complet" {...f.lier("nom")} autoComplete="name" />
      <Champ label="Email" {...f.lier("email")} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Champ label="Téléphone" aide="Transmis au commerce uniquement quand vous réservez." {...f.lier("telephone")} keyboardType="phone-pad" autoComplete="tel" />
      <Champ label="Mot de passe" aide="10 caractères minimum." {...f.lier("motDePasse")} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
      <Erreur>{f.erreur}</Erreur>
      <Bouton onPress={f.envoyer}>Créer mon compte</Bouton>
      <Lien onPress={() => router.replace("/connexion")}>{"J'ai déjà un compte"}</Lien>
    </Ecran>
  );
}
