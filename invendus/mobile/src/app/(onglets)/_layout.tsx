import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import { C } from "../../composants/ui";
import { useSession } from "../../lib/session";

const icone = (name: React.ComponentProps<typeof Ionicons>["name"]) =>
  function Icone({ color, size }: { color: unknown; size: number }) { return <Ionicons name={name} color={color as string} size={size} />; };

export default function Onglets() {
  const { moi } = useSession();
  return (
    <Tabs screenOptions={{ headerStyle: { backgroundColor: C.prune }, headerTintColor: "#fff", tabBarActiveTintColor: C.prune, tabBarInactiveTintColor: C.gris }}>
      <Tabs.Screen name="index" options={{ title: "Offres", headerTitle: "Dernière Fournée", tabBarIcon: icone("storefront-outline") }} />
      <Tabs.Screen name="reservations" options={{ title: "Mes paniers", tabBarIcon: icone("bag-handle-outline") }} />
      <Tabs.Screen name="commerce" options={{ title: "Mon commerce", tabBarIcon: icone("clipboard-outline"), href: moi?.commerce ? undefined : null }} />
      <Tabs.Screen name="compte" options={{ title: "Compte", tabBarIcon: icone("person-outline") }} />
    </Tabs>
  );
}
