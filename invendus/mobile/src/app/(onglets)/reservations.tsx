import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import type { ReservationClient } from "../../../../src/lib/api-types";
import { Lieu } from "../../composants/lieu";
import { Attente, Bouton, C, Carte, confirmer, Ecran, Erreur, Ligne, tenter, Texte } from "../../composants/ui";
import { api } from "../../lib/api";
import { useChargement } from "../../lib/chargement";
import { useSession } from "../../lib/session";

export default function MesPaniers() {
  const { moi } = useSession();
  const { donnees, erreur, enCours, recharger } = useChargement<ReservationClient[]>(moi ? "reservations" : null);
  if (!moi) return <Ecran><Texte>Connectez-vous pour retrouver vos paniers réservés et leur code de retrait.</Texte><Bouton onPress={() => router.push("/connexion")}>Se connecter</Bouton></Ecran>;

  async function annuler(id: string) {
    if (!(await confirmer("Annuler la réservation ?", "Le panier sera remis en vente.", "Annuler la réservation"))) return;
    await tenter(() => api(`reservations/${id}/annuler`, "POST"));
    await recharger();
  }
  const actives = donnees?.filter((r) => r.active) ?? [];
  const passees = donnees?.filter((r) => !r.active) ?? [];
  return (
    <Ecran enCours={enCours} recharger={recharger}>
      <Erreur>{erreur}</Erreur>
      {!donnees && !erreur && <Attente />}
      {donnees && !actives.length && <><Texte>Aucun panier à récupérer.</Texte><Bouton onPress={() => router.navigate("/")}>Voir les paniers du jour</Bouton></>}
      {actives.map((r) => (
        <Carte key={r.id}>
          <View style={s.ticket} accessible accessibilityLabel={`Code de retrait ${r.code.split("").join(" ")}`}>
            <Text style={{ color: "#fff", fontSize: 15 }}>Code de retrait</Text>
            <Text style={s.code}>{r.code}</Text>
          </View>
          <Texte gras>{r.offre.commerce.nom}</Texte>
          <Texte>{r.quantite} × {r.offre.titre}</Texte>
          <Texte>{r.offre.jour}, {r.offre.creneau}</Texte>
          <Texte gras>À payer sur place : {r.total}</Texte>
          <Lieu c={r.offre.commerce} />
          {r.annulable ? <Bouton secondaire onPress={() => annuler(r.id)}>Annuler la réservation</Bouton> : <Texte doux>Le retrait a commencé. Un empêchement ? Appelez le commerce.</Texte>}
        </Carte>
      ))}
      {passees.length > 0 && <Texte gras>Historique</Texte>}
      {passees.map((r) => (
        <View key={r.id} style={s.passee}>
          <Texte>{r.offre.commerce.nom}</Texte>
          <Ligne><Texte doux>{r.offre.jour} · {r.total}</Texte><Texte doux>{r.libelle}</Texte></Ligne>
        </View>
      ))}
    </Ecran>
  );
}
const s = StyleSheet.create({
  ticket: { backgroundColor: C.prune, borderRadius: 12, padding: 16, alignItems: "center" },
  code: { color: C.abricot, fontSize: 34, fontWeight: "800", letterSpacing: 6 },
  passee: { borderTopWidth: 1, borderColor: C.trait, paddingTop: 12 },
});
