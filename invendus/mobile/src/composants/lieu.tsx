import { Linking } from "react-native";
import type { Offre } from "../../../src/lib/api-types";
import { Lien, Ligne, Texte } from "./ui";

export function Lieu({ c }: { c: Offre["commerce"] }) {
  return (
    <>
      <Texte>{c.adresse}</Texte>
      <Ligne>
        <Lien onPress={() => void Linking.openURL(c.itineraire)}>Itinéraire</Lien>
        <Lien onPress={() => void Linking.openURL(`tel:${c.telephone}`)}>{`Appeler le ${c.telephone}`}</Lien>
      </Ligne>
    </>
  );
}
