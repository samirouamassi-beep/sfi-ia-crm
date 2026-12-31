import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { api, messageDe } from "./api";

/** Charge une ressource à chaque affichage de l'écran. `chemin` nul : rien à charger. */
export function useChargement<T>(chemin: string | null) {
  const [etat, setEtat] = useState<{ chemin: string | null; donnees?: T; erreur?: string }>({ chemin: null });
  const [enCours, setEnCours] = useState(false);
  const dernier = useRef(0);
  const recharger = useCallback(async () => {
    if (!chemin) return;
    // Seule la réponse la plus récente compte, si l'on change vite de filtre.
    const n = ++dernier.current;
    setEnCours(true);
    try {
      const donnees = await api<T>(chemin);
      if (n === dernier.current) setEtat({ chemin, donnees });
    } catch (e) {
      if (n === dernier.current) setEtat((p) => ({ chemin, donnees: p.chemin === chemin ? p.donnees : undefined, erreur: messageDe(e) }));
    } finally {
      if (n === dernier.current) setEnCours(false);
    }
  }, [chemin]);
  useFocusEffect(useCallback(() => { void recharger(); }, [recharger]));
  return { donnees: chemin ? etat.donnees : undefined, erreur: chemin ? etat.erreur : undefined, enCours, recharger };
}
