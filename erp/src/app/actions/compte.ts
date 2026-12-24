"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import * as comptes from "@/lib/comptes";
import { contexte, essayer, jetonSession, poserSession, type Etat } from "@/lib/contexte";
import { ErreurMetier, verifierDroit } from "@/lib/droits";
import { iceValide, nettoyer, siretValide, tvaIntraValide } from "@/lib/identifiants";
import { inscriptionOuverte } from "@/lib/inscription";

const champ = (f: FormData, n: string) => String(f.get(n) ?? "");

export async function seConnecter(_: Etat, f: FormData): Promise<Etat> {
  const r = await essayer(() => comptes.connecter(champ(f, "email"), champ(f, "motDePasse")));
  if (r.erreur !== undefined) return r;
  await poserSession(r.valeur);
  redirect("/");
}
export async function seDeconnecter() {
  const jeton = await jetonSession();
  if (jeton) await comptes.fermerSession(jeton);
  await poserSession("");
  redirect("/connexion");
}
export async function sInscrire(_: Etat, f: FormData): Promise<Etat> {
  if (!inscriptionOuverte()) return { erreur: "Les inscriptions sont fermées." };
  const r = await essayer(() => comptes.inscrire(Object.fromEntries(f)));
  if (r.erreur !== undefined) return r;
  await poserSession(r.valeur);
  redirect("/parametres?bienvenue=1");
}
export async function accepterInvitation(jeton: string, _: Etat, f: FormData): Promise<Etat> {
  const r = await essayer(() => comptes.accepterInvitation(jeton, { nom: f.get("nom") ?? undefined, motDePasse: champ(f, "motDePasse") }));
  if (r.erreur !== undefined) return r;
  await poserSession(r.valeur);
  redirect("/");
}
export async function changerSociete(f: FormData) {
  const ctx = await contexte();
  await essayer(async () => comptes.changerSociete((await jetonSession())!, ctx.utilisateurId, champ(f, "societeId")));
  revalidatePath("/", "layout");
  redirect("/");
}
export async function creerSociete(_: Etat, f: FormData): Promise<Etat> {
  const ctx = await contexte();
  const r = await essayer(() => comptes.creerSociete(ctx, Object.fromEntries(f)));
  if (r.erreur !== undefined) return r;
  await comptes.changerSociete((await jetonSession())!, ctx.utilisateurId, r.valeur);
  revalidatePath("/", "layout");
  redirect("/parametres?bienvenue=1");
}

export async function inviter(_: Etat, f: FormData): Promise<Etat> {
  const ctx = await contexte();
  const r = await essayer(() => comptes.inviter(ctx, Object.fromEntries(f)));
  if (r.erreur !== undefined) return r;
  revalidatePath("/parametres/equipe");
  const h = await headers();
  const hote = h.get("x-forwarded-host") ?? h.get("host");
  const protocole = h.get("x-forwarded-proto") ?? "http";
  return { ok: `Invitation créée pour ${champ(f, "email")}.`, lien: `${protocole}://${hote}/invitation/${r.valeur}` };
}
export async function annulerInvitation(id: string, _: Etat): Promise<Etat> {
  void _;
  const ctx = await contexte();
  const r = await essayer(() => comptes.annulerInvitation(ctx, id));
  revalidatePath("/parametres/equipe");
  return r.erreur !== undefined ? r : undefined;
}
export async function changerRole(adhesionId: string, _: Etat, f: FormData): Promise<Etat> {
  const ctx = await contexte();
  const r = await essayer(() => comptes.modifierMembre(ctx, adhesionId, champ(f, "role")));
  revalidatePath("/", "layout");
  return r.erreur !== undefined ? r : { ok: "Rôle modifié." };
}
export async function retirerMembre(adhesionId: string, _: Etat): Promise<Etat> {
  void _;
  const ctx = await contexte();
  const r = await essayer(() => comptes.modifierMembre(ctx, adhesionId, null));
  revalidatePath("/", "layout");
  return r.erreur !== undefined ? r : undefined;
}

const t = (max = 200) => z.string().trim().max(max).optional().transform((v) => v || null);
const code = z.string().optional().transform((v) => (v ? nettoyer(v) : "") || null);
const schema = z.object({
  nom: z.string().trim().min(1, "Indiquez le nom de la société.").max(150),
  formeJuridique: t(), capital: t(), adresse: t(), codePostal: t(20), ville: t(), telephone: t(50), email: t(), siteWeb: t(),
  ice: code.refine((v) => !v || iceValide(v), "L'ICE comporte 15 chiffres."),
  identifiantFiscal: t(50), registreCommerce: t(100), taxeProfessionnelle: t(50), cnss: t(50),
  siret: code.refine((v) => !v || siretValide(v), "Le SIRET est invalide."),
  tvaIntra: code.refine((v) => !v || tvaIntraValide(v), "Le n° de TVA intracommunautaire est invalide."),
  regimeTva: z.enum(["Normal", "Franchise"]),
  mentionExoneration: t(300),
  tvaSurDebits: z.string().optional().transform((v) => v === "on"),
  delaiPaiement: z.coerce.number("Délai invalide").int().min(0).max(180),
  tauxPenalites: z.string().optional().transform((v) => v?.trim().replace(",", ".") || null).pipe(z.string().regex(/^\d{1,2}(\.\d{1,2})?$/, "Taux de pénalités invalide.").nullable()),
  banque: t(), iban: code, bic: code, piedDePage: t(500),
});
export async function enregistrerSociete(_: Etat, f: FormData): Promise<Etat> {
  const ctx = await contexte();
  const r = await essayer(async () => {
    verifierDroit(ctx, "parametres");
    const lu = schema.safeParse(Object.fromEntries(f));
    if (!lu.success) throw new ErreurMetier(lu.error.issues[0].message);
    if (lu.data.regimeTva === "Franchise" && !lu.data.mentionExoneration) throw new ErreurMetier("Indiquez la mention d'exonération à imprimer sur les factures.");
    await ctx.base.societe.update({ where: { id: ctx.societeId }, data: lu.data });
    await ctx.base.evenement.create({ data: { societeId: ctx.societeId, utilisateurId: ctx.utilisateurId, action: "Réglages de la société modifiés" } });
  });
  if (r.erreur !== undefined) return r;
  revalidatePath("/", "layout");
  return { ok: "Réglages enregistrés." };
}
