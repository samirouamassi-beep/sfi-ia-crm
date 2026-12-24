"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import * as comptes from "@/lib/comptes";
import { contexte, essayer, jetonSession, poserSession, type Etat } from "@/lib/contexte";
import { ErreurMetier, verifierDroit } from "@/lib/droits";
import { iceValide, nettoyer, siretValide, tvaIntraValide } from "@/lib/identifiants";
import { emailConfigure, envoyerEmail, urlApplication } from "@/lib/email";
import { inscriptionOuverte } from "@/lib/inscription";
import { MARQUE } from "@/lib/marque";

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
  const destinataire = champ(f, "email").trim();
  const lien = urlApplication(`/invitation/${r.valeur}`);
  if (!emailConfigure()) return { ok: `Invitation créée pour ${destinataire}.`, lien };
  const envoi = await essayer(() => envoyerEmail({
    a: destinataire, nom: ctx.societe.nom, repondreA: ctx.utilisateur.email, sujet: `Invitation à rejoindre ${ctx.societe.nom}`,
    texte: `Bonjour,\n\n${ctx.utilisateur.nom} vous invite à rejoindre ${ctx.societe.nom} sur ${MARQUE.nom}.\n\nPour accepter, ouvrez ce lien (valable 7 jours) :\n${lien}\n\nSi vous n'attendiez pas cette invitation, ignorez cet email.`,
  }));
  if (envoi.erreur !== undefined) return { erreur: `Invitation créée, mais non envoyée. ${envoi.erreur}`, lien };
  return { ok: `Invitation envoyée à ${destinataire}.`, lien };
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

export async function motDePasseOublie(_: Etat, f: FormData): Promise<Etat> {
  if (!emailConfigure()) return { erreur: "L'envoi d'emails n'est pas configuré. Contactez l'administrateur du site." };
  const adresse = champ(f, "email");
  // Après la réponse : sa durée ne trahit pas l'existence du compte.
  after(async () => {
    const d = await comptes.demanderReinitialisation(adresse);
    if (!d) return;
    await essayer(() => envoyerEmail({
      a: d.email, sujet: `Réinitialiser votre mot de passe ${MARQUE.nom}`,
      texte: `Bonjour,\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable une heure, une seule fois) :\n${urlApplication(`/reinitialisation/${d.jeton}`)}\n\nSi vous n'avez rien demandé, ignorez cet email : votre mot de passe ne change pas.`,
    }));
  });
  return { ok: "Si un compte existe avec cette adresse, un email vient de lui être envoyé. Pensez à vérifier les courriers indésirables." };
}
export async function reinitialiser(jeton: string, _: Etat, f: FormData): Promise<Etat> {
  const r = await essayer(() => comptes.reinitialiser(jeton, champ(f, "motDePasse")));
  if (r.erreur !== undefined) return r;
  await poserSession("");
  redirect("/connexion?motdepasse=change");
}
export async function testerEmail(): Promise<Etat> {
  const ctx = await contexte();
  const r = await essayer(async () => {
    verifierDroit(ctx, "parametres");
    await envoyerEmail({ a: ctx.utilisateur.email, sujet: `Test d'envoi ${MARQUE.nom}`, texte: "L'envoi d'emails fonctionne." });
  });
  return r.erreur !== undefined ? r : { ok: `Email de test envoyé à ${ctx.utilisateur.email}.` };
}
