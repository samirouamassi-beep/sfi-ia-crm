import { router } from "expo-router";
import { Linking, StyleSheet, Text, View } from "react-native";
import type { Tableau } from "../../../../src/lib/api-types";
import { Attente, Bouton, C, Carte, confirmer, Ecran, Erreur, Lien, Prix, tenter, Texte, Titre } from "../../composants/ui";
import { api } from "../../lib/api";
import { useChargement } from "../../lib/chargement";
import { useSession } from "../../lib/session";

export default function MonCommerce() {
  const { moi, actualiser } = useSession();
  const fiche = moi?.commerce;
  const { donnees: t, erreur, enCours, recharger } = useChargement<Tableau>(fiche ? "commerce" : null);
  if (!fiche) return <Ecran><Texte>Aucun commerce enregistré.</Texte></Ecran>;

  async function agir(chemin: string, confirmation?: [string, string, string]) {
    if (confirmation && !(await confirmer(...confirmation))) return;
    await tenter(() => api(chemin, "POST"));
    await recharger();
  }
  // Tirer pour rafraîchir relit aussi la fiche : elle peut venir d'être validée.
  const toutRecharger = () => { void recharger(); actualiser().catch(() => {}); };
  return (
    <Ecran enCours={enCours} recharger={toutRecharger}>
      <Titre>{fiche.nom}</Titre>
      {fiche.statut === "VALIDE" && <Bouton onPress={() => router.push("/commerce/publier")}>Publier un panier</Bouton>}
      {fiche.statut === "EN_ATTENTE" && <View style={s.avis}><Texte gras>Fiche en cours de vérification</Texte><Texte>Vous pourrez publier dès qu&apos;elle sera validée. Tirez l&apos;écran vers le bas pour actualiser.</Texte></View>}
      {fiche.statut === "SUSPENDU" && <Erreur>Commerce suspendu : vos offres ne sont plus visibles et vous ne pouvez pas publier.</Erreur>}
      <Lien onPress={() => router.push("/commerce/fiche")}>Modifier la fiche</Lien>
      <Erreur>{erreur}</Erreur>
      {!t && !erreur && <Attente />}
      {t && (
        <View style={s.chiffres}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {([["Paniers sauvés", t.sauves], ["Encaissé", t.recettes], ["Non récupérés", t.absents]] as const).map(([l, v]) => (
              <View key={l} style={{ flex: 1, alignItems: "center" }} accessible><Text style={s.valeur} adjustsFontSizeToFit numberOfLines={1}>{v}</Text><Text style={s.legende}>{l}</Text></View>
            ))}
          </View>
          <Text style={s.legende}>Depuis le début du mois</Text>
        </View>
      )}
      {t && !t.paniers.length && fiche.statut === "VALIDE" && <Texte doux>Aucune offre en cours. Publiez vos invendus du jour en moins d&apos;une minute.</Texte>}
      {t?.paniers.map((p) => (
        <Carte key={p.id}>
          <Texte gras>{p.titre}</Texte>
          <Texte>{p.jour}, {p.creneau}</Texte>
          <Prix prix={p.prix} initial={p.prixInitial} reduction={p.reduction} />
          <Texte>{p.termine ? "Créneau terminé, réservations à clôturer" : p.enVente ? `${p.restant} sur ${p.quantite} encore en vente` : p.restant ? "Vente arrêtée" : "Tout est réservé"}</Texte>
          {p.reservations.map((r) => (
            <View key={r.id} style={s.reservation}>
              <Text style={s.code}>{r.code}</Text>
              <Texte>{r.quantite} panier{r.quantite > 1 ? "s" : ""}, {r.total}</Texte>
              <Lien onPress={() => void Linking.openURL(`tel:${r.client.telephone}`)}>{`${r.client.nom}, ${r.client.telephone}`}</Lien>
              {r.ouverte ? (
                <View style={{ gap: 8 }}>
                  <Bouton onPress={() => agir(`reservations/${r.id}/remis`)}>Remis et payé</Bouton>
                  {p.termine
                    ? <Bouton secondaire onPress={() => agir(`reservations/${r.id}/absent`, ["Client absent ?", "Trois absences bloquent ses prochaines réservations.", "Confirmer l'absence"])}>Pas venu</Bouton>
                    : <Bouton secondaire onPress={() => agir(`reservations/${r.id}/annuler`, ["Annuler cette réservation ?", "Le client n'est pas prévenu automatiquement : appelez-le.", "Annuler la réservation"])}>Annuler</Bouton>}
                </View>
              ) : <Texte doux>{r.libelle}</Texte>}
            </View>
          ))}
          {p.enVente && <Bouton secondaire onPress={() => agir(`paniers/${p.id}/retirer`, ["Arrêter la vente ?", "Les réservations déjà prises restent à honorer.", "Arrêter la vente"])}>Arrêter la vente</Bouton>}
        </Carte>
      ))}
    </Ecran>
  );
}
const s = StyleSheet.create({
  avis: { backgroundColor: C.abricot, borderRadius: 12, padding: 14, gap: 4 },
  chiffres: { gap: 8, backgroundColor: C.brume, borderRadius: 16, padding: 16 },
  valeur: { fontSize: 22, fontWeight: "800", color: C.prune },
  legende: { fontSize: 14, color: C.gris, textAlign: "center" },
  reservation: { borderTopWidth: 1, borderColor: C.trait, paddingTop: 12, gap: 4 },
  code: { fontSize: 22, fontWeight: "800", letterSpacing: 3, color: C.prune },
});
