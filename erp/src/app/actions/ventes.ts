"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { contexte, essayer, type Etat } from "@/lib/contexte";
import { TYPES_DOCUMENT, type TypeDocument } from "@/lib/listes";
import { envoyerDocument } from "@/lib/envois";
import * as ventes from "@/lib/ventes";

async function executer(f: (ctx: Awaited<ReturnType<typeof contexte>>) => Promise<unknown>, ok?: string): Promise<Etat> {
  const ctx = await contexte();
  const r = await essayer(() => f(ctx));
  if (r.erreur !== undefined) return r;
  revalidatePath("/", "layout");
  return ok ? { ok } : undefined;
}
async function ouvrir(f: (ctx: Awaited<ReturnType<typeof contexte>>) => Promise<string>): Promise<Etat> {
  const ctx = await contexte();
  const r = await essayer(() => f(ctx));
  if (r.erreur !== undefined) return r;
  revalidatePath("/", "layout");
  redirect(`/documents/${r.valeur}`);
}

export async function enregistrerDocument(type: TypeDocument, id: string | null, _: Etat, f: FormData): Promise<Etat> {
  if (!Object.hasOwn(TYPES_DOCUMENT, type)) return { erreur: "Type de document inconnu." };
  let lignes: unknown;
  try {
    lignes = JSON.parse(String(f.get("lignes")));
  } catch {
    return { erreur: "Lignes illisibles." };
  }
  return ouvrir((ctx) => ventes.enregistrerBrouillon(ctx, type, { ...Object.fromEntries(f), lignes }, id ?? undefined));
}
export async function valider(id: string): Promise<Etat> {
  return executer((ctx) => ventes.validerDocument(ctx, id));
}
export async function supprimer(id: string): Promise<Etat> {
  const ctx = await contexte();
  const r = await essayer(() => ventes.supprimerBrouillon(ctx, id));
  if (r.erreur !== undefined) return r;
  revalidatePath("/", "layout");
  redirect(`/ventes/${TYPES_DOCUMENT[r.valeur].segment}`);
}
export async function changerStatut(id: string, statut: string): Promise<Etat> {
  return executer((ctx) => ventes.changerStatut(ctx, id, statut));
}
export async function commander(id: string): Promise<Etat> {
  return ouvrir((ctx) => ventes.creerCommandeDepuisDevis(ctx, id));
}
export async function facturer(id: string): Promise<Etat> {
  return ouvrir((ctx) => ventes.facturer(ctx, id));
}
export async function facturerAcompte(id: string, _: Etat, f: FormData): Promise<Etat> {
  const p = String(f.get("pourcentage")).replace(",", ".");
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(p)) return { erreur: "Pourcentage invalide." };
  return ouvrir((ctx) => ventes.facturerAcompte(ctx, id, Number(p)));
}
export async function creerAvoir(id: string): Promise<Etat> {
  return ouvrir((ctx) => ventes.creerAvoir(ctx, id));
}
export async function enregistrerReglement(id: string, _: Etat, f: FormData): Promise<Etat> {
  return executer((ctx) => ventes.enregistrerReglement(ctx, id, Object.fromEntries(f)), "Règlement enregistré.");
}
export async function annulerReglement(id: string): Promise<Etat> {
  return executer((ctx) => ventes.annulerReglement(ctx, id));
}
export async function relancer(id: string): Promise<Etat> {
  return executer((ctx) => ventes.enregistrerRelance(ctx, id), "Relance enregistrée.");
}
export async function envoyer(id: string, relance: boolean, _: Etat, f: FormData): Promise<Etat> {
  return ouvrir(async (ctx) => {
    await envoyerDocument({ ...ctx, email: ctx.utilisateur.email }, id, Object.fromEntries(f), relance === true);
    return id;
  });
}
