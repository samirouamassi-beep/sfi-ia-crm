// Cycle de vente : devis → commande → facture (acomptes, solde) → avoir, règlements, relances.
// Chaque fonction vérifie elle-même les droits et travaille dans une transaction.
import { z } from "zod";
import { basePour, type Tx } from "./db";
import { calculerTotaux, centimes, enDecimal, part } from "./calculs";
import { ajouterJours, ecartJours, jour } from "./dates";
import { ErreurMetier, permissionDocument, verifierDroit } from "./droits";
import { iceValide, sirenValide } from "./identifiants";
import { MODES_REGLEMENT, NATURES, STATUT_VALIDE, TYPES_DOCUMENT, tauxAutorises, type TypeDocument } from "./listes";

export type Ctx = { societeId: string; utilisateurId: string; role: string; aujourdhui: Date };

const decimal = (entiers: number, decimales: number, signe = false) =>
  z.string().trim().transform((s) => s.replace(",", ".").replace(/\s/g, "")).pipe(
    z.string().regex(new RegExp(`^${signe ? "-?" : ""}\\d{1,${entiers}}(\\.\\d{1,${decimales}})?$`), "Nombre invalide")
  );
const dateFacultative = z.string().nullish().transform((v, c) => {
  if (!v) return null;
  const d = jour(v);
  if (!d) c.addIssue({ code: "custom", message: "Date invalide" });
  return d;
});
const facultatif = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);

export const schemaBrouillon = z.object({
  clientId: z.string().min(1, "Choisissez un client."),
  objet: facultatif(200),
  referenceClient: facultatif(100),
  dateLivraison: dateFacultative,
  delaiJours: z.coerce.number().int().min(0).max(365),
  motifExoneration: facultatif(300),
  notes: facultatif(2000),
  lignes: z
    .array(
      z.object({
        articleId: z.string().nullish().transform((v) => v || null),
        designation: z.string().trim().min(1, "Chaque ligne doit avoir une désignation.").max(1000),
        nature: z.enum(NATURES as [string, ...string[]]),
        unite: z.string().trim().min(1).max(20),
        quantite: decimal(8, 3, true),
        prixHt: decimal(9, 2),
        remise: decimal(3, 2).refine((v) => Number(v) <= 100, "Remise supérieure à 100 %"),
        tauxTva: decimal(2, 2),
      })
    )
    .min(1, "Ajoutez au moins une ligne.")
    .max(200),
});
export type SaisieDocument = z.input<typeof schemaBrouillon>;

type LigneNouvelle = {
  articleId?: string | null;
  designation: string;
  nature: string;
  unite: string;
  quantite: string;
  prixHt: string;
  remise: string;
  tauxTva: string;
};

// --- Outils internes -------------------------------------------------------------------------

async function journaliser(tx: Tx, ctx: Ctx, action: string, documentId?: string) {
  await tx.evenement.create({ data: { societeId: ctx.societeId, utilisateurId: ctx.utilisateurId, action, documentId } });
}

/** Verrouille puis relit un document : deux actions simultanées passent l'une après l'autre. */
async function verrouiller(tx: Tx, ctx: Ctx, id: string) {
  await tx.$queryRaw`SELECT id FROM "Document" WHERE id = ${id} AND "societeId" = ${ctx.societeId} FOR UPDATE`;
  const doc = await tx.document.findFirst({ where: { id }, include: { lignes: { orderBy: { ordre: "asc" } } } });
  if (!doc) throw new ErreurMetier("Document introuvable.");
  return doc;
}
type DocumentComplet = Awaited<ReturnType<typeof verrouiller>>;

function preparerLignes(societeId: string, lignes: LigneNouvelle[]) {
  const t = calculerTotaux(lignes);
  return {
    totaux: { totalHt: enDecimal(t.ht), totalTva: enDecimal(t.tva), totalTtc: enDecimal(t.ttc) },
    lignes: lignes.map((l, i) => ({
      societeId,
      articleId: l.articleId ?? null,
      ordre: i,
      designation: l.designation,
      nature: l.nature,
      unite: l.unite,
      quantite: l.quantite,
      prixHt: l.prixHt,
      remise: l.remise,
      tauxTva: l.tauxTva,
      totalHt: enDecimal(t.lignes[i]),
    })),
  };
}
const copier = (lignes: DocumentComplet["lignes"]): LigneNouvelle[] =>
  lignes.map((l) => ({
    articleId: l.articleId,
    designation: l.designation,
    nature: l.nature,
    unite: l.unite,
    quantite: l.quantite.toString(),
    prixHt: l.prixHt.toString(),
    remise: l.remise.toString(),
    tauxTva: l.tauxTva.toString(),
  }));

async function creerDocument(
  tx: Tx,
  ctx: Ctx,
  type: TypeDocument,
  entete: {
    clientId: string;
    origineId?: string;
    acompte?: boolean;
    objet?: string | null;
    referenceClient?: string | null;
    dateLivraison?: Date | null;
    delaiJours: number;
    motifExoneration?: string | null;
    notes?: string | null;
  },
  lignes: LigneNouvelle[]
) {
  const p = preparerLignes(ctx.societeId, lignes);
  const doc = await tx.document.create({
    data: { societeId: ctx.societeId, type, statut: "Brouillon", ...entete, ...p.totaux },
  });
  await tx.ligneDocument.createMany({ data: p.lignes.map((l) => ({ ...l, documentId: doc.id })) });
  await journaliser(tx, ctx, "Brouillon créé", doc.id);
  return doc.id;
}

async function delaiClient(tx: Tx, ctx: Ctx, clientId: string) {
  const [s, c] = await Promise.all([
    tx.societe.findUniqueOrThrow({ where: { id: ctx.societeId } }),
    tx.client.findFirstOrThrow({ where: { id: clientId } }),
  ]);
  return c.delaiPaiement ?? s.delaiPaiement;
}

/** Factures issues d'un document, hors celles entièrement annulées par avoir. */
async function facturesActives(tx: Tx, origineId: string) {
  const factures = await tx.document.findMany({
    where: { origineId, type: "FACTURE" },
    include: { lignes: true, derives: { where: { type: "AVOIR", statut: "Validé" }, include: { lignes: true } } },
  });
  return factures.filter((f) => {
    const avoirs = f.derives.reduce((s, a) => s + centimes(a.totalHt), 0);
    return f.statut === "Brouillon" || avoirs === 0 || avoirs < centimes(f.totalHt);
  });
}
const aBrouillon = (docs: { statut: string }[]) => docs.some((d) => d.statut === "Brouillon");

/** Bases HT par taux, nettes des avoirs. */
function basesNettes(f: Awaited<ReturnType<typeof facturesActives>>[number]) {
  const bases = new Map<number, number>();
  const ajouter = (lignes: DocumentComplet["lignes"], signe: number) =>
    calculerTotaux(lignes).ventilation.forEach((v) => bases.set(v.taux, (bases.get(v.taux) ?? 0) + signe * v.base));
  ajouter(f.lignes, 1);
  f.derives.forEach((a) => ajouter(a.lignes, -1));
  return bases;
}

async function recalculerSolde(tx: Tx, factureId: string) {
  const [f, regles, avoirs] = await Promise.all([
    tx.document.findFirstOrThrow({ where: { id: factureId } }),
    tx.reglement.aggregate({ where: { factureId }, _sum: { montant: true } }),
    tx.document.aggregate({ where: { origineId: factureId, type: "AVOIR", statut: "Validé" }, _sum: { totalTtc: true } }),
  ]);
  const solde = centimes(f.totalTtc) - centimes(regles._sum.montant ?? 0) - centimes(avoirs._sum.totalTtc ?? 0);
  await tx.document.update({ where: { id: factureId }, data: { solde: enDecimal(solde) } });
  return solde;
}

// --- Brouillons ------------------------------------------------------------------------------

export async function enregistrerBrouillon(ctx: Ctx, type: TypeDocument, saisie: unknown, id?: string): Promise<string> {
  verifierDroit(ctx, permissionDocument(type));
  const lu = schemaBrouillon.safeParse(saisie);
  if (!lu.success) throw new ErreurMetier(lu.error.issues[0].message);
  const { lignes, ...entete } = lu.data;

  return basePour(ctx.societeId).$transaction(async (tx) => {
    const societe = await tx.societe.findUniqueOrThrow({ where: { id: ctx.societeId } });
    const taux = tauxAutorises(societe);
    if (lignes.some((l) => !taux.includes(Number(l.tauxTva)))) throw new ErreurMetier("Taux de TVA non autorisé pour cette société.");
    const client = await tx.client.findFirst({ where: { id: entete.clientId } });
    if (!client) throw new ErreurMetier("Client introuvable.");
    const articles = [...new Set(lignes.flatMap((l) => l.articleId ?? []))];
    if ((await tx.article.count({ where: { id: { in: articles } } })) !== articles.length) throw new ErreurMetier("Article introuvable.");

    if (!id) {
      if (type === "AVOIR") throw new ErreurMetier("Un avoir se crée depuis une facture.");
      return creerDocument(tx, ctx, type, entete, lignes);
    }
    const doc = await verrouiller(tx, ctx, id);
    if (doc.type !== type || doc.statut !== "Brouillon") throw new ErreurMetier("Seul un brouillon peut être modifié.");
    if (doc.origineId && doc.clientId !== entete.clientId) throw new ErreurMetier("Le client est imposé par le document d'origine.");
    const p = preparerLignes(ctx.societeId, lignes);
    await tx.ligneDocument.deleteMany({ where: { documentId: id } });
    await tx.document.update({ where: { id }, data: { ...entete, ...p.totaux } });
    await tx.ligneDocument.createMany({ data: p.lignes.map((l) => ({ ...l, documentId: id })) });
    return id;
  });
}

export async function supprimerBrouillon(ctx: Ctx, id: string) {
  return basePour(ctx.societeId).$transaction(async (tx) => {
    const doc = await verrouiller(tx, ctx, id);
    verifierDroit(ctx, permissionDocument(doc.type));
    if (doc.statut !== "Brouillon") throw new ErreurMetier("Seul un brouillon peut être supprimé.");
    await tx.document.delete({ where: { id } });
    return doc.type as TypeDocument;
  });
}

// --- Validation ------------------------------------------------------------------------------

type SocieteV = Awaited<ReturnType<Tx["societe"]["findUniqueOrThrow"]>>;
type ClientV = Awaited<ReturnType<Tx["client"]["findFirstOrThrow"]>>;

/** Mentions obligatoires manquantes pour émettre une facture ou un avoir. */
export function mentionsManquantes(s: SocieteV, c: ClientV): string[] {
  const m: string[] = [];
  if (!s.adresse || !s.ville) m.push("adresse de votre société");
  if (s.pays === "MA") {
    if (!s.ice) m.push("ICE de votre société");
    if (!s.identifiantFiscal) m.push("identifiant fiscal (IF) de votre société");
    if (!s.registreCommerce) m.push("registre de commerce (RC) de votre société");
  } else {
    if (!s.siret) m.push("SIRET de votre société");
    if (s.regimeTva === "Normal" && !s.tvaIntra) m.push("n° de TVA intracommunautaire de votre société");
  }
  if (!c.adresse || !c.ville) m.push("adresse du client");
  if (c.type !== "Particulier" && c.pays === s.pays) {
    if (s.pays === "MA" && !(c.ice && iceValide(c.ice))) m.push("ICE du client");
    if (s.pays === "FR" && !(c.siren && sirenValide(c.siren))) m.push("SIREN du client");
  }
  return m;
}

function identiteVendeur(s: SocieteV) {
  const {
    nom, formeJuridique, pays, devise, capital, adresse, codePostal, ville, telephone, email, siteWeb, ice, identifiantFiscal,
    registreCommerce, taxeProfessionnelle, cnss, siret, tvaIntra, regimeTva, mentionExoneration, tvaSurDebits, banque, iban, bic, piedDePage,
  } = s;
  return {
    nom, formeJuridique, pays, devise, capital, adresse, codePostal, ville, telephone, email, siteWeb, ice, identifiantFiscal,
    registreCommerce, taxeProfessionnelle, cnss, siret, tvaIntra, regimeTva, mentionExoneration, tvaSurDebits, banque, iban, bic, piedDePage,
    tauxPenalites: s.tauxPenalites?.toString() ?? null,
  };
}
function identiteAcheteur(c: ClientV) {
  const { nom, type, pays, contact, email, adresse, codePostal, ville, ice, identifiantFiscal, siren, tvaIntra } = c;
  return { nom, type, pays, contact, email, adresse, codePostal, ville, ice, identifiantFiscal, siren, tvaIntra };
}
export type Vendeur = ReturnType<typeof identiteVendeur>;
export type Acheteur = ReturnType<typeof identiteAcheteur>;
export { identiteVendeur, identiteAcheteur };

export async function validerDocument(ctx: Ctx, id: string): Promise<string> {
  return basePour(ctx.societeId).$transaction(async (tx) => {
    // Le parent d'abord, toujours dans cet ordre, pour éviter les interblocages.
    const { origineId } = (await tx.document.findFirst({ where: { id }, select: { origineId: true } })) ?? {};
    const origine = origineId ? await verrouiller(tx, ctx, origineId) : null;
    const doc = await verrouiller(tx, ctx, id);
    const type = doc.type as TypeDocument;
    verifierDroit(ctx, permissionDocument(type));
    if (doc.statut !== "Brouillon") throw new ErreurMetier("Ce document est déjà validé.");
    if (doc.lignes.length === 0) throw new ErreurMetier("Ajoutez au moins une ligne.");
    if (centimes(doc.totalTtc) < 0) throw new ErreurMetier("Le total ne peut pas être négatif : passez par un avoir.");

    const societe = await tx.societe.findUniqueOrThrow({ where: { id: ctx.societeId } });
    const client = await tx.client.findFirstOrThrow({ where: { id: doc.clientId } });
    const fiscal = type === "FACTURE" || type === "AVOIR";

    if (fiscal) {
      const manquantes = mentionsManquantes(societe, client);
      if (manquantes.length) throw new ErreurMetier(`Mentions obligatoires à compléter : ${manquantes.join(", ")}.`);
      const exonere = doc.lignes.some((l) => Number(l.tauxTva) === 0);
      if (exonere && !(societe.regimeTva === "Franchise" ? societe.mentionExoneration : doc.motifExoneration))
        throw new ErreurMetier("Une ligne est à 0 % de TVA : indiquez le motif d'exonération.");
    }
    if (type === "AVOIR") {
      if (!origine) throw new ErreurMetier("Facture d'origine introuvable.");
      await controlerPlafondAvoir(tx, origine, doc);
    }

    const annee = ctx.aujourdhui.getUTCFullYear();
    const [{ dernier }] = await tx.$queryRaw<{ dernier: number }[]>`
      INSERT INTO "Compteur" ("societeId", type, annee, dernier) VALUES (${ctx.societeId}, ${type}, ${annee}, 1)
      ON CONFLICT ("societeId", type, annee) DO UPDATE SET dernier = "Compteur".dernier + 1
      RETURNING dernier`;
    const numero = `${TYPES_DOCUMENT[type].prefixe}-${annee}-${String(dernier).padStart(4, "0")}`;

    await tx.document.update({
      where: { id },
      data: {
        numero,
        statut: STATUT_VALIDE[type],
        dateEmission: ctx.aujourdhui,
        dateEcheance: type === "DEVIS" || type === "FACTURE" ? ajouterJours(ctx.aujourdhui, doc.delaiJours) : null,
        dateLivraison: type === "FACTURE" && !doc.acompte ? (doc.dateLivraison ?? ctx.aujourdhui) : doc.dateLivraison,
        solde: type === "FACTURE" ? doc.totalTtc : 0,
        vendeur: identiteVendeur(societe),
        acheteur: identiteAcheteur(client),
      },
    });
    await journaliser(tx, ctx, `Validé sous le numéro ${numero}`, id);

    if (type === "FACTURE" && !doc.acompte && origine?.type === "COMMANDE")
      await tx.document.update({ where: { id: origine.id }, data: { statut: "Facturée" } });
    if (type === "AVOIR" && origine) {
      await recalculerSolde(tx, origine.id);
      await journaliser(tx, ctx, `Avoir ${numero} imputé`, origine.id);
      // Facture entièrement annulée : sa commande redevient facturable.
      if (origine.origineId && !origine.acompte && !(await facturesActives(tx, origine.origineId)).some((f) => f.id === origine.id))
        await tx.document.updateMany({ where: { id: origine.origineId, type: "COMMANDE", statut: "Facturée" }, data: { statut: "Confirmée" } });
    }
    return numero;
  });
}

async function controlerPlafondAvoir(tx: Tx, facture: DocumentComplet, avoir: DocumentComplet) {
  const precedents = await tx.document.findMany({
    where: { origineId: facture.id, type: "AVOIR", statut: "Validé" },
    include: { lignes: true },
  });
  const reste = new Map(calculerTotaux(facture.lignes).ventilation.map((v) => [v.taux, v.base]));
  for (const a of [...precedents, avoir])
    for (const v of calculerTotaux(a.lignes).ventilation) reste.set(v.taux, (reste.get(v.taux) ?? 0) - v.base);
  if ([...reste.values()].some((r) => r < 0)) throw new ErreurMetier("L'avoir dépasse ce qui reste à créditer sur la facture (pour un même taux de TVA).");
}

// --- Suite du cycle --------------------------------------------------------------------------

const TRANSITIONS: Record<string, Record<string, string[]>> = {
  DEVIS: { Envoyé: ["Accepté", "Refusé"], Accepté: ["Refusé"], Refusé: ["Envoyé"] },
  COMMANDE: { Confirmée: ["Annulée"] },
};
export const transitionsPossibles = (type: string, statut: string) => TRANSITIONS[type]?.[statut] ?? [];

export async function changerStatut(ctx: Ctx, id: string, statut: string) {
  return basePour(ctx.societeId).$transaction(async (tx) => {
    const doc = await verrouiller(tx, ctx, id);
    verifierDroit(ctx, permissionDocument(doc.type));
    if (!transitionsPossibles(doc.type, doc.statut).includes(statut)) throw new ErreurMetier("Changement de statut impossible.");
    if (["Refusé", "Annulée"].includes(statut)) {
      const commandes = await tx.document.count({ where: { origineId: id, type: "COMMANDE", statut: { not: "Annulée" } } });
      if (commandes || (await facturesActives(tx, id)).length) throw new ErreurMetier("Impossible : un document en découle déjà.");
    }
    await tx.document.update({ where: { id }, data: { statut } });
    await journaliser(tx, ctx, `Statut : ${statut}`, id);
  });
}

export async function creerCommandeDepuisDevis(ctx: Ctx, devisId: string) {
  verifierDroit(ctx, "ventes");
  return basePour(ctx.societeId).$transaction(async (tx) => {
    const devis = await verrouiller(tx, ctx, devisId);
    if (devis.type !== "DEVIS" || devis.statut !== "Accepté") throw new ErreurMetier("Le devis doit être accepté.");
    const existe = await tx.document.count({ where: { origineId: devisId, type: "COMMANDE", statut: { not: "Annulée" } } });
    if (existe || (await facturesActives(tx, devisId)).length) throw new ErreurMetier("Ce devis a déjà une commande ou une facture.");
    return creerDocument(tx, ctx, "COMMANDE", {
      clientId: devis.clientId, origineId: devis.id, objet: devis.objet, referenceClient: devis.referenceClient,
      delaiJours: await delaiClient(tx, ctx, devis.clientId), motifExoneration: devis.motifExoneration, notes: devis.notes,
    }, copier(devis.lignes));
  });
}

/** Facture le total d'un devis accepté ou d'une commande, acomptes déduits. */
export async function facturer(ctx: Ctx, origineId: string) {
  verifierDroit(ctx, "factures");
  return basePour(ctx.societeId).$transaction(async (tx) => {
    const src = await verrouiller(tx, ctx, origineId);
    if (!((src.type === "DEVIS" && src.statut === "Accepté") || (src.type === "COMMANDE" && src.statut === "Confirmée")))
      throw new ErreurMetier("Seul un devis accepté ou une commande confirmée peut être facturé.");
    if (src.type === "DEVIS" && (await tx.document.count({ where: { origineId, type: "COMMANDE", statut: { not: "Annulée" } } })))
      throw new ErreurMetier("Ce devis a une commande : facturez la commande.");
    const factures = await facturesActives(tx, origineId);
    if (aBrouillon(factures)) throw new ErreurMetier("Une facture en brouillon existe déjà : validez-la ou supprimez-la.");
    if (factures.some((f) => !f.acompte)) throw new ErreurMetier("Ce document est déjà facturé.");

    const deductions = factures.flatMap((f) =>
      [...basesNettes(f)].filter(([, base]) => base > 0).map(([taux, base]): LigneNouvelle => ({
        designation: `Déduction de l'acompte ${f.numero}`, nature: f.lignes[0].nature, unite: "forfait",
        quantite: "-1", prixHt: enDecimal(base), remise: "0", tauxTva: String(taux),
      }))
    );
    return creerDocument(tx, ctx, "FACTURE", {
      clientId: src.clientId, origineId: src.id, objet: src.objet, referenceClient: src.referenceClient, dateLivraison: src.dateLivraison,
      delaiJours: await delaiClient(tx, ctx, src.clientId), motifExoneration: src.motifExoneration, notes: src.notes,
    }, [...copier(src.lignes), ...deductions]);
  });
}

export async function facturerAcompte(ctx: Ctx, commandeId: string, pourcentage: number) {
  verifierDroit(ctx, "factures");
  if (!(pourcentage > 0 && pourcentage < 100)) throw new ErreurMetier("Le pourcentage d'acompte doit être compris entre 0 et 100.");
  return basePour(ctx.societeId).$transaction(async (tx) => {
    const cde = await verrouiller(tx, ctx, commandeId);
    if (cde.type !== "COMMANDE" || cde.statut !== "Confirmée") throw new ErreurMetier("Un acompte se facture sur une commande confirmée.");
    const factures = await facturesActives(tx, commandeId);
    if (aBrouillon(factures)) throw new ErreurMetier("Une facture en brouillon existe déjà : validez-la ou supprimez-la.");
    if (factures.some((f) => !f.acompte)) throw new ErreurMetier("Cette commande est déjà facturée.");
    const ventilation = calculerTotaux(cde.lignes).ventilation;
    const lignes = ventilation.map((v): LigneNouvelle & { base: number } => ({
      designation: `Acompte de ${String(pourcentage).replace(".", ",")} % sur la commande ${cde.numero}`,
      nature: cde.lignes.find((l) => Number(l.tauxTva) === v.taux)!.nature, unite: "forfait",
      quantite: "1", base: part(v.base, pourcentage), prixHt: enDecimal(Math.max(0, part(v.base, pourcentage))), remise: "0", tauxTva: String(v.taux),
    }));
    for (const [i, v] of ventilation.entries()) {
      const deja = factures.reduce((s, f) => s + (basesNettes(f).get(v.taux) ?? 0), 0);
      if (deja + lignes[i].base > v.base) throw new ErreurMetier("Le cumul des acomptes dépasse le montant de la commande.");
    }
    return creerDocument(tx, ctx, "FACTURE", {
      clientId: cde.clientId, origineId: cde.id, acompte: true, objet: cde.objet, referenceClient: cde.referenceClient,
      delaiJours: await delaiClient(tx, ctx, cde.clientId), motifExoneration: cde.motifExoneration,
    }, lignes.map(({ base: _base, ...l }) => (void _base, l)));
  });
}

export async function creerAvoir(ctx: Ctx, factureId: string) {
  verifierDroit(ctx, "factures");
  return basePour(ctx.societeId).$transaction(async (tx) => {
    // La commande d'abord : même ordre de verrouillage que facturer().
    const { origineId } = (await tx.document.findFirst({ where: { id: factureId }, select: { origineId: true } })) ?? {};
    if (origineId) await verrouiller(tx, ctx, origineId);
    const f = await verrouiller(tx, ctx, factureId);
    if (f.type !== "FACTURE" || f.statut !== "Validée") throw new ErreurMetier("Un avoir se crée depuis une facture validée.");
    const brouillon = await tx.document.findFirst({ where: { origineId: factureId, type: "AVOIR", statut: "Brouillon" } });
    if (brouillon) return brouillon.id;
    if (f.acompte && origineId && (await facturesActives(tx, origineId)).some((x) => !x.acompte))
      throw new ErreurMetier("Cet acompte est déduit de la facture de solde : créditez ou supprimez d'abord celle-ci.");
    return creerDocument(tx, ctx, "AVOIR", {
      clientId: f.clientId, origineId: f.id, objet: `Avoir sur facture ${f.numero}`, referenceClient: f.referenceClient,
      delaiJours: 0, motifExoneration: f.motifExoneration,
    }, copier(f.lignes));
  });
}

// --- Règlements et relances ------------------------------------------------------------------

export const schemaReglement = z.object({
  date: z.string().transform((v, c) => jour(v) ?? (c.addIssue({ code: "custom", message: "Date invalide" }), z.NEVER)),
  montant: decimal(11, 2),
  mode: z.enum(MODES_REGLEMENT as [string, ...string[]], "Mode de règlement invalide"),
  reference: facultatif(100),
});

/** Encaissement ou, si la facture est créditrice après avoir, remboursement au client. */
export async function enregistrerReglement(ctx: Ctx, factureId: string, saisie: unknown) {
  verifierDroit(ctx, "factures");
  const lu = schemaReglement.safeParse(saisie);
  if (!lu.success) throw new ErreurMetier(lu.error.issues[0].message);
  const montant = centimes(lu.data.montant);
  if (montant === 0) throw new ErreurMetier("Le montant doit être supérieur à zéro.");
  if (lu.data.date > ctx.aujourdhui) throw new ErreurMetier("La date de règlement est dans le futur.");
  return basePour(ctx.societeId).$transaction(async (tx) => {
    const f = await verrouiller(tx, ctx, factureId);
    if (f.type !== "FACTURE" || f.statut !== "Validée") throw new ErreurMetier("La facture n'est pas validée.");
    const solde = centimes(f.solde);
    if (solde === 0) throw new ErreurMetier("Cette facture est déjà soldée.");
    if (montant > Math.abs(solde)) throw new ErreurMetier("Le montant dépasse le solde de la facture.");
    const signe = solde < 0 ? -montant : montant;
    await tx.reglement.create({
      data: { societeId: ctx.societeId, factureId, date: lu.data.date, montant: enDecimal(signe), mode: lu.data.mode, reference: lu.data.reference },
    });
    await recalculerSolde(tx, factureId);
    await journaliser(tx, ctx, `${signe < 0 ? "Remboursement" : "Règlement"} de ${enDecimal(montant)} (${lu.data.mode})`, factureId);
  });
}

export async function annulerReglement(ctx: Ctx, reglementId: string) {
  verifierDroit(ctx, "factures");
  return basePour(ctx.societeId).$transaction(async (tx) => {
    const lien = await tx.reglement.findFirst({ where: { id: reglementId } });
    if (!lien) throw new ErreurMetier("Règlement introuvable.");
    await verrouiller(tx, ctx, lien.factureId);
    const { count } = await tx.reglement.deleteMany({ where: { id: reglementId } });
    if (!count) throw new ErreurMetier("Règlement déjà annulé.");
    await recalculerSolde(tx, lien.factureId);
    await journaliser(tx, ctx, `Règlement de ${lien.montant} du ${lien.date.toISOString().slice(0, 10)} annulé`, lien.factureId);
    return lien.factureId;
  });
}

export function verifierRelance(ctx: Ctx, f: { type: string; statut: string; solde: { toString(): string }; dateEcheance: Date | null }) {
  verifierDroit(ctx, "factures");
  if (f.type !== "FACTURE" || f.statut !== "Validée" || centimes(f.solde) <= 0 || !f.dateEcheance || ecartJours(ctx.aujourdhui, f.dateEcheance) <= 0)
    throw new ErreurMetier("Seule une facture échue et non soldée peut être relancée.");
}
export async function enregistrerRelance(ctx: Ctx, factureId: string) {
  verifierDroit(ctx, "factures");
  return basePour(ctx.societeId).$transaction(async (tx) => {
    const f = await verrouiller(tx, ctx, factureId);
    verifierRelance(ctx, f);
    const niveau = Math.min(3, (await tx.relance.count({ where: { factureId } })) + 1);
    await tx.relance.create({ data: { societeId: ctx.societeId, factureId, niveau, date: ctx.aujourdhui } });
    await journaliser(tx, ctx, `Relance de niveau ${niveau}`, factureId);
  });
}
