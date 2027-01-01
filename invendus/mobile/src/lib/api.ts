import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// En développement, le serveur tourne sur la même machine qu'Expo : on reprend son adresse IP.
const hote = Constants.expoConfig?.hostUri?.split(":")[0];
const BASE = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "") || (__DEV__ && hote ? `http://${hote}:3000` : "");

const CLE = "invendus_jeton";
let jeton: string | null = null;
let surExpiration = () => {};
export const quandSessionExpire = (f: () => void) => { surExpiration = f; };

// Le navigateur (développement seulement) n'a pas de coffre : le jeton y reste en mémoire.
export async function restaurerJeton() {
  jeton = Platform.OS === "web" ? null : await SecureStore.getItemAsync(CLE);
  return jeton !== null;
}
export async function garderJeton(valeur: string | null) {
  jeton = valeur;
  if (Platform.OS === "web") return;
  await (valeur ? SecureStore.setItemAsync(CLE, valeur) : SecureStore.deleteItemAsync(CLE));
}

export class ErreurApi extends Error {
  constructor(message: string, readonly statut: number) { super(message); }
}

export async function api<T>(chemin: string, methode: "GET" | "POST" | "PUT" | "DELETE" = "GET", corps?: object): Promise<T> {
  if (!BASE) throw new ErreurApi("Adresse du serveur non configurée (EXPO_PUBLIC_API_URL).", 0);
  const envoye = jeton;
  const arret = new AbortController();
  const minuteur = setTimeout(() => arret.abort(), 15_000);
  try {
    const r = await fetch(`${BASE}/api/${chemin}`, {
      method: methode, signal: arret.signal, body: corps && JSON.stringify(corps),
      headers: { ...(corps && { "Content-Type": "application/json" }), ...(envoye && { Authorization: `Bearer ${envoye}` }) },
    });
    const donnees = await r.json().catch(() => null);
    if (r.ok && donnees !== null) return donnees as T;
    if (r.status === 401 && envoye && envoye === jeton) surExpiration();
    throw new ErreurApi(donnees?.erreur ?? "Le serveur ne répond pas correctement.", r.status);
  } catch (e) {
    if (e instanceof ErreurApi) throw e;
    throw new ErreurApi("Connexion impossible. Vérifiez votre réseau et réessayez.", 0);
  } finally {
    clearTimeout(minuteur);
  }
}
export const messageDe = (e: unknown) => (e instanceof Error ? e.message : "Une erreur est survenue.");
