import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import type { Offre } from "../../../../src/lib/api-types";
import { Lieu } from "../../composants/lieu";
import { Attente, Bouton, Carte, Ecran, Erreur, Prix, Puces, Texte, Titre } from "../../composants/ui";
import { api, messageDe } from "../../lib/api";
import { useChargement } from "../../lib/chargement";
import { useSession } from "../../lib/session";

export default function DetailOffre() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { moi } = useSession();
  const { donnees: o, erreur, enCours, recharger } = useChargement<Offre>(`offres/${encodeURIComponent(id)}`);
  const [quantite, setQuantite] = useState("1");
  const [refus, setRefus] = useState("");

  async function reserver() {
    setRefus("");
    try {
      await api("reservations", "POST", { offreId: id, quantite: Number(quantite) });
      router.dismissTo("/reservations");
    } catch (e) {
      setRefus(messageDe(e));
      setQuantite("1");
      await recharger();
    }
  }
  return (
    <Ecran enCours={enCours} recharger={recharger}>
      <Erreur>{erreur}</Erreur>
      {!o && !erreur && <Attente />}
      {o && (
        <>
          <Texte doux>{o.commerce.type}</Texte>
          <Titre>{o.commerce.nom}</Titre>
          <Texte>{o.titre}</Texte>
          <Carte>
            <Prix prix={o.prix} initial={o.prixInitial} reduction={o.reduction} />
            <Texte gras>Retrait {o.jour}, {o.creneau}</Texte>
            {!o.disponible ? <Texte>Cette offre n&apos;est plus disponible.</Texte> : moi ? (
              <>
                {o.maximum > 1 && <Puces label="Nombre de paniers" valeur={quantite} choisir={setQuantite} options={Array.from({ length: o.maximum }, (_, i) => ({ v: String(i + 1), t: `${i + 1} panier${i ? "s" : ""}` }))} />}
                <Bouton onPress={reserver}>Réserver</Bouton>
                <Texte doux>Vous payez au commerce. Annulation gratuite jusqu&apos;au début du retrait. Le commerce verra votre nom et votre téléphone.</Texte>
              </>
            ) : <Bouton onPress={() => router.push("/connexion")}>Se connecter pour réserver</Bouton>}
            <Erreur>{refus}</Erreur>
          </Carte>
          {o.description && <Texte>{o.description}</Texte>}
          <Texte gras>Allergènes</Texte>
          <Texte>{o.allergenes ?? "Non précisés par le commerce. En cas d'allergie, appelez avant de réserver."}</Texte>
          <Texte gras>Où récupérer le panier</Texte>
          <Lieu c={o.commerce} />
        </>
      )}
    </Ecran>
  );
}
