import { router } from "expo-router";
import { Bouton, Champ, Ecran, Erreur, Texte } from "../composants/ui";
import { api } from "../lib/api";
import { useFormulaire } from "../lib/formulaire";
import { useSession } from "../lib/session";

export default function Supprimer() {
  const { oublier } = useSession();
  const f = useFormulaire({ motDePasse: "" }, async (v) => { await api("moi", "DELETE", v); await oublier(); router.dismissTo("/"); });
  return (
    <Ecran>
      <Texte>Vos données personnelles sont effacées et votre commerce n&apos;est plus visible. C&apos;est définitif.</Texte>
      <Champ label="Mot de passe" {...f.lier("motDePasse")} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
      <Erreur>{f.erreur}</Erreur>
      <Bouton onPress={f.envoyer}>Supprimer définitivement</Bouton>
    </Ecran>
  );
}
