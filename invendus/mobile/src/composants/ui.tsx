import { useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { messageDe } from "../lib/api";

export const C = { prune: "#4a1d3f", abricot: "#ffc845", brume: "#f5f2f6", encre: "#1f1a24", gris: "#5f5866", trait: "#ddd6e0", rouge: "#a11b1b", vert: "#14603a" };

export function Ecran({ children, enCours, recharger }: { children: React.ReactNode; enCours?: boolean; recharger?: () => void }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: "#fff" }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <ScrollView
        contentContainerStyle={s.ecran} keyboardShouldPersistTaps="handled"
        refreshControl={recharger && <RefreshControl refreshing={!!enCours} onRefresh={recharger} tintColor={C.prune} colors={[C.prune]} />}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export const Titre = ({ children }: { children: React.ReactNode }) => <Text accessibilityRole="header" style={s.titre}>{children}</Text>;
export const Texte = ({ children, doux, gras }: { children: React.ReactNode; doux?: boolean; gras?: boolean }) => <Text style={[s.texte, doux && { color: C.gris }, gras && { fontWeight: "700" }]}>{children}</Text>;
export const Erreur = ({ children }: { children?: string }) => (children ? <Text accessibilityRole="alert" style={s.erreur}>{children}</Text> : null);
export const Attente = () => <ActivityIndicator color={C.prune} size="large" style={{ marginVertical: 48 }} />;
export const Carte = ({ children }: { children: React.ReactNode }) => <View style={s.carte}>{children}</View>;

export function Bouton({ children, onPress, secondaire, desactive }: { children: string; onPress: () => unknown; secondaire?: boolean; desactive?: boolean }) {
  const [enCours, setEnCours] = useState(false);
  const inactif = enCours || desactive;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: inactif, busy: enCours }} disabled={inactif}
      onPress={async () => { setEnCours(true); try { await onPress(); } finally { setEnCours(false); } }}
      style={({ pressed }) => [s.bouton, secondaire && s.secondaire, (pressed || inactif) && { opacity: 0.6 }]}
    >
      <Text style={[s.boutonTexte, secondaire && { color: C.prune }]}>{children}</Text>
    </Pressable>
  );
}
export function Lien({ children, onPress }: { children: string; onPress: () => void }) {
  return <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} style={{ minHeight: 44, justifyContent: "center" }}><Text style={s.lien}>{children}</Text></Pressable>;
}
export function Champ({ label, aide, ...props }: { label: string; aide?: string } & TextInputProps) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={C.gris} {...props} style={[s.champ, props.multiline && { minHeight: 80, textAlignVertical: "top" }]} />
      {aide && <Text style={s.aide}>{aide}</Text>}
    </View>
  );
}
export function Puces<T extends string>({ options, valeur, choisir, label }: { options: readonly { v: T; t: string }[]; valeur: T; choisir: (v: T) => void; label: string }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
      {options.map((o) => {
        const actif = o.v === valeur;
        return (
          <Pressable key={o.v} accessibilityRole="button" accessibilityState={{ selected: actif }} onPress={() => choisir(o.v)} style={[s.puce, actif && { backgroundColor: C.prune, borderColor: C.prune }]}>
            <Text style={{ fontSize: 15, color: actif ? "#fff" : C.encre }}>{o.t}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
export function Prix({ prix, initial, reduction }: { prix: string; initial: string; reduction: number }) {
  return (
    <View accessible accessibilityLabel={`${prix} au lieu de ${initial}`} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Text style={s.prix}>{prix}</Text>
      <Text style={{ fontSize: 15, color: C.gris, textDecorationLine: "line-through" }}>{initial}</Text>
      <Text style={{ fontSize: 15, fontWeight: "700", color: C.prune }}>−{reduction} %</Text>
    </View>
  );
}
export const Ligne = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: "row", gap: 12, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>{children}</View>;

export function informer(titre: string, message: string) {
  if (Platform.OS === "web") window.alert(message);
  else Alert.alert(titre, message);
}
/** Demande confirmation. Alert n'existe pas dans le navigateur, utilisé en développement. */
export function confirmer(titre: string, message: string, oui: string): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(window.confirm(`${titre}\n${message}`));
  return new Promise((ok) => Alert.alert(titre, message, [{ text: "Retour", style: "cancel", onPress: () => ok(false) }, { text: oui, onPress: () => ok(true) }], { cancelable: true, onDismiss: () => ok(false) }));
}
/** Exécute une action hors formulaire et affiche son éventuelle erreur. */
export async function tenter(f: () => Promise<unknown>) {
  try { await f(); } catch (e) { informer("Action impossible", messageDe(e)); }
}

const s = StyleSheet.create({
  ecran: { padding: 16, gap: 16, paddingBottom: 40, width: "100%", maxWidth: 640, alignSelf: "center" },
  titre: { fontSize: 26, fontWeight: "800", color: C.prune },
  texte: { fontSize: 16, lineHeight: 23, color: C.encre },
  erreur: { fontSize: 15, color: C.rouge, backgroundColor: "#fdeeee", padding: 12, borderRadius: 10 },
  carte: { borderWidth: 1, borderColor: C.trait, borderRadius: 16, padding: 16, gap: 12, backgroundColor: "#fff" },
  bouton: { minHeight: 50, borderRadius: 12, backgroundColor: C.prune, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  secondaire: { backgroundColor: "#fff", borderWidth: 1, borderColor: C.prune },
  boutonTexte: { fontSize: 16, fontWeight: "700", color: "#fff" },
  lien: { fontSize: 16, fontWeight: "600", color: C.prune, textDecorationLine: "underline" },
  label: { fontSize: 15, fontWeight: "600", color: C.encre },
  champ: { minHeight: 48, borderWidth: 1, borderColor: "#8d8494", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: C.encre, backgroundColor: "#fff" },
  aide: { fontSize: 14, color: C.gris },
  puce: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: "#8d8494", backgroundColor: "#fff" },
  prix: { fontSize: 20, fontWeight: "800", color: C.prune, backgroundColor: C.abricot, borderRadius: 8, overflow: "hidden", paddingHorizontal: 10, paddingVertical: 3 },
});
