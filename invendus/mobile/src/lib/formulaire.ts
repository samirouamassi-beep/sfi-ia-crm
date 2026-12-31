import { useState } from "react";
import { messageDe } from "./api";

/** État d'un formulaire de champs texte, avec envoi et message d'erreur. */
export function useFormulaire<T extends Record<string, string>>(initial: T, envoi: (v: T) => Promise<void>) {
  const [v, setV] = useState(initial);
  const [erreur, setErreur] = useState("");
  const modifier = (champ: keyof T) => (valeur: string) => setV((a) => ({ ...a, [champ]: valeur }));
  return {
    v, setV, erreur, setErreur, modifier,
    lier: (champ: keyof T) => ({ value: v[champ], onChangeText: modifier(champ) }),
    envoyer: async () => {
      setErreur("");
      try { await envoi(v); } catch (e) { setErreur(messageDe(e)); }
    },
  };
}
