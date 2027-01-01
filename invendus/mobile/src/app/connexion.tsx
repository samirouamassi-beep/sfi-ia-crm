import { router } from "expo-router";
import { Bouton, Champ, Ecran, Erreur, Lien } from "../composants/ui";
import { useFormulaire } from "../lib/formulaire";
import { revenir } from "../lib/navigation";
import { useSession } from "../lib/session";

export default function Connexion() {
  const { ouvrir } = useSession();
  const f = useFormulaire({ email: "", motDePasse: "" }, async (v) => { await ouvrir("connexion", v); revenir(); });
  return (
    <Ecran>
      <Champ label="Email" {...f.lier("email")} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="username" />
      <Champ label="Mot de passe" {...f.lier("motDePasse")} secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" onSubmitEditing={f.envoyer} />
      <Erreur>{f.erreur}</Erreur>
      <Bouton onPress={f.envoyer}>Se connecter</Bouton>
      <Lien onPress={() => router.replace("/inscription")}>Créer un compte</Lien>
    </Ecran>
  );
}
