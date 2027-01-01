import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Offres } from "../../../../src/lib/api-types";
import { Attente, Bouton, C, Ecran, Erreur, Ligne, Prix, Puces, Texte, Titre, tenter } from "../../composants/ui";
import { useChargement } from "../../lib/chargement";
import { lirePosition } from "../../lib/position";

export default function Accueil() {
  const [ville, setVille] = useState("");
  const [type, setType] = useState("");
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);
  const q = new URLSearchParams({ ville, type, ...(position && { lat: position.lat.toFixed(3), lng: position.lng.toFixed(3) }) });
  const { donnees, erreur, enCours, recharger } = useChargement<Offres>(`offres?${q.toString()}`);
  // Les filtres restent affichés pendant le rechargement.
  const [listes, setListes] = useState<Pick<Offres, "villes" | "types">>({ villes: [], types: [] });
  if (donnees && donnees.villes !== listes.villes) setListes(donnees);
  const villes = ville && !listes.villes.includes(ville) ? [ville, ...listes.villes] : listes.villes;

  return (
    <Ecran enCours={enCours} recharger={recharger}>
      <Titre>Les invendus du jour, à prix réduit</Titre>
      <Puces label="Ville" valeur={ville} choisir={setVille} options={[{ v: "", t: "Toutes les villes" }, ...villes.map((v) => ({ v, t: v }))]} />
      <Puces label="Type de commerce" valeur={type} choisir={setType} options={[{ v: "", t: "Tous les commerces" }, ...listes.types.map((v) => ({ v, t: v }))]} />
      <Bouton secondaire onPress={() => (position ? setPosition(null) : tenter(async () => setPosition(await lirePosition())))}>
        {position ? "Trié par distance · Désactiver" : "Trier autour de moi"}
      </Bouton>
      <Erreur>{erreur}</Erreur>
      {!donnees && !erreur && <Attente />}
      {donnees?.offres.length === 0 && (
        <View style={{ paddingVertical: 32, gap: 6 }}>
          <Texte gras>{ville || type ? "Aucun panier ne correspond à ces filtres." : "Aucun panier disponible pour le moment."}</Texte>
          <Texte doux>Les commerces publient surtout en fin de journée. Revenez un peu plus tard.</Texte>
        </View>
      )}
      {donnees?.offres.map((o) => (
        <Pressable key={o.id} accessibilityRole="button" onPress={() => router.push(`/offre/${o.id}`)} style={({ pressed }) => [s.offre, pressed && { backgroundColor: C.brume }]}>
          <Text style={s.lieu}>{[o.commerce.type, o.commerce.ville, o.distance].filter(Boolean).join(" · ")}</Text>
          <Text style={s.nom}>{o.commerce.nom}</Text>
          <Texte>{o.titre}</Texte>
          <Prix prix={o.prix} initial={o.prixInitial} reduction={o.reduction} />
          <Ligne>
            <Texte>{o.jour}, {o.creneau}</Texte>
            <Text style={[s.lieu, o.restant <= 2 && { color: C.rouge, fontWeight: "700" }]}>{o.restant} restant{o.restant > 1 ? "s" : ""}</Text>
          </Ligne>
        </Pressable>
      ))}
    </Ecran>
  );
}
const s = StyleSheet.create({
  offre: { borderWidth: 1, borderColor: C.trait, borderRadius: 16, padding: 16, gap: 8 },
  lieu: { fontSize: 15, color: C.gris },
  nom: { fontSize: 19, fontWeight: "700", color: C.encre },
});
