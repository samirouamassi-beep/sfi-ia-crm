import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Moi } from "../../../src/lib/api-types";
import { api, garderJeton, quandSessionExpire, restaurerJeton } from "./api";

type Session = {
  moi: Moi | null;
  pret: boolean;
  ouvrir: (chemin: "connexion" | "inscription", saisie: object) => Promise<void>;
  fermer: () => Promise<void>;
  oublier: () => Promise<void>;
  actualiser: () => Promise<void>;
};
const Contexte = createContext<Session | null>(null);

export function FournisseurSession({ children }: { children: React.ReactNode }) {
  const [moi, setMoi] = useState<Moi | null>(null);
  const [pret, setPret] = useState(false);

  const actualiser = useCallback(async () => setMoi(await api<Moi>("moi")), []);
  const oublier = useCallback(async () => { setMoi(null); await garderJeton(null); }, []);
  useEffect(() => {
    quandSessionExpire(() => void oublier());
    // Hors réseau au démarrage : le jeton est conservé, l'écran Compte permet de réessayer.
    restaurerJeton().then((present) => (present ? actualiser() : undefined)).catch(() => {}).finally(() => setPret(true));
  }, [actualiser, oublier]);

  const valeur = useMemo<Session>(() => ({
    moi, pret, actualiser, oublier,
    ouvrir: async (chemin, saisie) => { await garderJeton((await api<{ jeton: string }>(chemin, "POST", saisie)).jeton); await actualiser(); },
    fermer: async () => { await api("deconnexion", "POST").catch(() => {}); await oublier(); },
  }), [moi, pret, actualiser, oublier]);
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}
export function useSession() {
  const s = useContext(Contexte);
  if (!s) throw new Error("useSession hors de FournisseurSession");
  return s;
}
