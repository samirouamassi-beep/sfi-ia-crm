"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { contexte, essayer, type Etat } from "@/lib/contexte";
import { ErreurMetier, verifierDroit } from "@/lib/droits";
import { iceValide, nettoyer, sirenValide, tvaIntraValide } from "@/lib/identifiants";
import { NATURES, PAYS_CLIENT, tauxAutorises, TYPES_CLIENT } from "@/lib/listes";

const t = (max = 200) => z.string().trim().max(max).optional().transform((v) => v || null);
const code = z.string().optional().transform((v) => (v ? nettoyer(v) : "") || null);
const actif = z.string().optional().transform((v) => v !== "non");

const schemaClient = z.object({
  nom: z.string().trim().min(1, "Indiquez le nom du client.").max(200),
  type: z.enum(TYPES_CLIENT as [string, ...string[]]),
  pays: z.enum(Object.keys(PAYS_CLIENT) as [string, ...string[]]),
  contact: t(), email: t(), telephone: t(50), adresse: t(), codePostal: t(20), ville: t(),
  ice: code.refine((v) => !v || iceValide(v), "L'ICE comporte 15 chiffres."),
  identifiantFiscal: t(50),
  siren: code.transform((v) => (v?.length === 14 ? v.slice(0, 9) : v)).refine((v) => !v || sirenValide(v), "Le SIREN est invalide."),
  tvaIntra: code.refine((v) => !v || tvaIntraValide(v), "Le n° de TVA intracommunautaire est invalide."),
  delaiPaiement: z.string().optional().transform((v) => (v ? Number(v) : null)).pipe(z.number("Délai invalide").int().min(0).max(180).nullable()),
  notes: t(2000), actif,
});
const schemaArticle = z.object({
  reference: z.string().trim().min(1, "Indiquez une référence.").max(50),
  designation: z.string().trim().min(1, "Indiquez une désignation.").max(200),
  description: t(1000),
  nature: z.enum(NATURES as [string, ...string[]]),
  unite: z.string().trim().min(1).max(20),
  prixHt: z.string().transform((v) => v.replace(",", ".").replace(/\s/g, "")).pipe(z.string().regex(/^\d{1,9}(\.\d{1,2})?$/, "Prix invalide.")),
  tauxTva: z.string().regex(/^\d{1,2}(\.\d{1,2})?$/),
  actif,
});
function lire<T>(s: z.ZodType<T>, f: FormData): T {
  const r = s.safeParse(Object.fromEntries(f));
  if (!r.success) throw new ErreurMetier(r.error.issues[0].message);
  return r.data;
}

export async function enregistrerClient(id: string | null, _: Etat, f: FormData): Promise<Etat> {
  const ctx = await contexte();
  const r = await essayer(async () => {
    verifierDroit(ctx, "tiers");
    const data = lire(schemaClient, f);
    if (!id) return (await ctx.base.client.create({ data: { ...data, societeId: ctx.societeId } })).id;
    const { count } = await ctx.base.client.updateMany({ where: { id }, data });
    if (!count) throw new ErreurMetier("Client introuvable.");
    return id;
  });
  if (r.erreur !== undefined) return r;
  revalidatePath("/", "layout");
  redirect(`/clients/${r.valeur}`);
}
export async function enregistrerArticle(id: string | null, _: Etat, f: FormData): Promise<Etat> {
  const ctx = await contexte();
  const r = await essayer(async () => {
    verifierDroit(ctx, "tiers");
    const data = lire(schemaArticle, f);
    const taux = tauxAutorises(ctx.societe);
    if (!taux.includes(Number(data.tauxTva))) throw new ErreurMetier("Taux de TVA non autorisé pour cette société.");
    if (await ctx.base.article.count({ where: { reference: data.reference, ...(id && { id: { not: id } }) } })) throw new ErreurMetier("Cette référence existe déjà.");
    if (!id) await ctx.base.article.create({ data: { ...data, societeId: ctx.societeId } });
    else if (!(await ctx.base.article.updateMany({ where: { id }, data })).count) throw new ErreurMetier("Article introuvable.");
  });
  if (r.erreur !== undefined) return r;
  revalidatePath("/articles");
  redirect("/articles");
}
