import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { lireSession, SESSION_SECONDES } from "./comptes";
import { ErreurMetier } from "./erreurs";

const COOKIE = "invendus_session";

export async function poserSession(jeton: string) {
  (await cookies()).set(COOKIE, jeton, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: jeton ? SESSION_SECONDES : 0,
  });
}
export const jetonSession = async () => (await cookies()).get(COOKIE)?.value;

export const utilisateurCourant = cache(async () => {
  const jeton = await jetonSession();
  return jeton ? lireSession(jeton) : null;
});
/** Point de passage obligé des pages et actions privées. */
export async function exigerUtilisateur(suite = "/") {
  return (await utilisateurCourant()) ?? redirect(`/connexion?suite=${encodeURIComponent(suite)}`);
}
/** N'accepte qu'un chemin interne, pour ne pas renvoyer vers un autre site après connexion. */
export const cheminInterne = (v: unknown) => (typeof v === "string" && /^\/(?![/\\])[^\s\\]*$/.test(v) ? v : "/");

export type Etat = { erreur?: string; ok?: string } | undefined;

/** Exécute une action et transforme les erreurs métier en message ; les autres remontent. */
export async function essayer<T>(f: () => Promise<T>): Promise<{ valeur: T; erreur?: undefined } | { erreur: string }> {
  try {
    return { valeur: await f() };
  } catch (e) {
    if (e instanceof ErreurMetier) return { erreur: e.message };
    throw e;
  }
}
