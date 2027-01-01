"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as commerces from "@/lib/commerces";
import * as comptes from "@/lib/comptes";
import { cheminInterne, essayer, exigerUtilisateur, jetonSession, poserSession, type Etat } from "@/lib/contexte";
import * as paniers from "@/lib/paniers";

const champ = (f: FormData, n: string) => String(f.get(n) ?? "");
const actualiser = () => revalidatePath("/", "layout");

export async function seConnecter(suite: string, _: Etat, f: FormData): Promise<Etat> {
  const r = await essayer(() => comptes.connecter(champ(f, "email"), champ(f, "motDePasse")));
  if (r.erreur !== undefined) return r;
  await poserSession(r.valeur);
  redirect(cheminInterne(suite));
}
export async function sInscrire(suite: string, _: Etat, f: FormData): Promise<Etat> {
  const r = await essayer(() => comptes.inscrire(Object.fromEntries(f)));
  if (r.erreur !== undefined) return r;
  await poserSession(r.valeur);
  redirect(cheminInterne(suite));
}
export async function seDeconnecter() {
  const jeton = await jetonSession();
  if (jeton) await comptes.fermerSession(jeton);
  await poserSession("");
  redirect("/");
}

export async function reserver(panierId: string, _: Etat, f: FormData): Promise<Etat> {
  const u = await exigerUtilisateur(`/paniers/${panierId}`);
  const r = await essayer(() => paniers.reserver(u.id, panierId, champ(f, "quantite")));
  actualiser();
  if (r.erreur !== undefined) return r;
  redirect("/reservations");
}
export async function annuler(id: string): Promise<Etat> {
  const u = await exigerUtilisateur("/reservations");
  const r = await essayer(() => paniers.annulerReservation(u.id, id));
  actualiser();
  return r.erreur !== undefined ? r : undefined;
}

export async function enregistrerCommerce(_: Etat, f: FormData): Promise<Etat> {
  const u = await exigerUtilisateur("/commerce/profil");
  const r = await essayer(() => commerces.enregistrerCommerce(u.id, Object.fromEntries(f)));
  if (r.erreur !== undefined) return r;
  actualiser();
  redirect("/commerce");
}
export async function publier(_: Etat, f: FormData): Promise<Etat> {
  const u = await exigerUtilisateur("/commerce/nouveau");
  const r = await essayer(() => paniers.publierPanier(u.id, Object.fromEntries(f)));
  if (r.erreur !== undefined) return r;
  actualiser();
  redirect("/commerce");
}
export async function retirer(id: string): Promise<Etat> {
  const u = await exigerUtilisateur("/commerce");
  const r = await essayer(() => paniers.retirerPanier(u.id, id));
  actualiser();
  return r.erreur !== undefined ? r : undefined;
}
export async function cloturer(id: string, statut: "RECUPEREE" | "ABSENT"): Promise<Etat> {
  const u = await exigerUtilisateur("/commerce");
  const r = await essayer(() => paniers.cloturerReservation(u.id, id, statut));
  actualiser();
  return r.erreur !== undefined ? r : undefined;
}
export async function changerStatutCommerce(id: string, statut: string): Promise<Etat> {
  const u = await exigerUtilisateur("/admin");
  const r = await essayer(() => commerces.changerStatutCommerce(u, id, statut));
  actualiser();
  return r.erreur !== undefined ? r : undefined;
}
export async function supprimerCompte(_: Etat, f: FormData): Promise<Etat> {
  const u = await exigerUtilisateur("/compte");
  const r = await essayer(() => comptes.supprimerCompte(u.id, champ(f, "motDePasse")));
  if (r.erreur !== undefined) return r;
  await poserSession("");
  redirect("/");
}
