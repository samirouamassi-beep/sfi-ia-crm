// Contexte de la requête : utilisateur, société active, rôle. Point de passage obligé des pages.
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { basePour } from "./db";
import { lireSession, SESSION_SECONDES } from "./comptes";
import { aujourdhuiPour } from "./dates";
import { ErreurMetier, peut, type Permission } from "./droits";

export const COOKIE_SESSION = "erp_session";

export async function poserSession(jeton: string) {
  (await cookies()).set(COOKIE_SESSION, jeton, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDES,
  });
}
export async function jetonSession() {
  return (await cookies()).get(COOKIE_SESSION)?.value;
}

export const sessionCourante = cache(async () => {
  const jeton = await jetonSession();
  return jeton ? lireSession(jeton) : null;
});

export const contexte = cache(async () => {
  const s = await sessionCourante();
  if (!s) redirect("/connexion");
  return {
    ...s,
    societeId: s.societe.id,
    utilisateurId: s.utilisateur.id,
    aujourdhui: aujourdhuiPour(s.societe.pays),
    base: basePour(s.societe.id),
    peut: (p: Permission) => peut(s.role, p),
  };
});

/** Pour les pages de saisie : renvoie à l'accueil si le rôle ne suffit pas. */
export async function exiger(permission: Permission) {
  const ctx = await contexte();
  if (!ctx.peut(permission)) redirect("/");
  return ctx;
}

export type Etat = { erreur?: string; ok?: string; lien?: string } | undefined;

/** Exécute une action et transforme les erreurs métier en message ; les autres remontent. */
export async function essayer<T>(f: () => Promise<T>): Promise<{ valeur: T; erreur?: undefined } | { erreur: string }> {
  try {
    return { valeur: await f() };
  } catch (e) {
    if (e instanceof ErreurMetier) return { erreur: e.message };
    throw e;
  }
}
