import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { FournisseurSession } from "../lib/session";
import { C } from "../composants/ui";

export default function Racine() {
  return (
    <FournisseurSession>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerStyle: { backgroundColor: C.prune }, headerTintColor: "#fff", headerBackTitle: "Retour" }}>
        <Stack.Screen name="(onglets)" options={{ headerShown: false, title: "Accueil" }} />
        <Stack.Screen name="offre/[id]" options={{ title: "Panier" }} />
        <Stack.Screen name="connexion" options={{ title: "Connexion" }} />
        <Stack.Screen name="inscription" options={{ title: "Créer un compte" }} />
        <Stack.Screen name="supprimer" options={{ title: "Supprimer mon compte" }} />
        <Stack.Screen name="commerce/fiche" options={{ title: "Fiche du commerce" }} />
        <Stack.Screen name="commerce/publier" options={{ title: "Publier un panier" }} />
      </Stack>
    </FournisseurSession>
  );
}
