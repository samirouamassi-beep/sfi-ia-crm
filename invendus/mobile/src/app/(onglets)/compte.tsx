import { router } from "expo-router";
import { Attente, Bouton, Ecran, Lien, Texte, Titre } from "../../composants/ui";
import { useSession } from "../../lib/session";

export default function Compte() {
  const { moi, pret, fermer } = useSession();
  if (!pret) return <Ecran><Attente /></Ecran>;
  if (!moi) return (
    <Ecran>
      <Titre>Bienvenue</Titre>
      <Texte>Créez un compte pour réserver des paniers, ou pour vendre les invendus de votre commerce.</Texte>
      <Bouton onPress={() => router.push("/inscription")}>Créer un compte</Bouton>
      <Bouton secondaire onPress={() => router.push("/connexion")}>Se connecter</Bouton>
    </Ecran>
  );
  return (
    <Ecran>
      <Titre>{moi.nom}</Titre>
      <Texte>{moi.email}</Texte>
      <Texte>{moi.telephone}</Texte>
      {!moi.commerce && <Bouton onPress={() => router.push("/commerce/fiche")}>Inscrire mon commerce</Bouton>}
      <Bouton secondaire onPress={fermer}>Se déconnecter</Bouton>
      <Lien onPress={() => router.push("/supprimer")}>Supprimer mon compte</Lien>
    </Ecran>
  );
}
