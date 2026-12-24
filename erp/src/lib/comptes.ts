// Comptes, sessions, sociétés, invitations. Utilise le client non cloisonné : chaque requête
// sur une société porte donc explicitement son identifiant.
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { prisma } from "./db";
import { ErreurMetier, ROLES, verifierDroit } from "./droits";
import { MENTION_FRANCHISE_FR, PAYS_SOCIETE, type Pays } from "./listes";

const SESSION_MS = 14 * 24 * 3600_000;
export const SESSION_SECONDES = SESSION_MS / 1000;
const INVITATION_MS = 7 * 24 * 3600_000;

const empreinte = (jeton: string) => createHash("sha256").update(jeton).digest("hex");
const nouveauJeton = () => randomBytes(32).toString("base64url");

function deriver(motDePasse: string, sel: Buffer): Promise<Buffer> {
  return new Promise((ok, ko) =>
    scrypt(motDePasse.normalize(), sel, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, cle) => (e ? ko(e) : ok(cle)))
  );
}
async function hacher(motDePasse: string) {
  const sel = randomBytes(16);
  return `${sel.toString("hex")}:${(await deriver(motDePasse, sel)).toString("hex")}`;
}
async function verifier(motDePasse: string, hash: string) {
  const [sel, cle] = hash.split(":");
  const attendu = Buffer.from(cle, "hex");
  return timingSafeEqual(await deriver(motDePasse, Buffer.from(sel, "hex")), attendu);
}
const HASH_LEURRE = `${"00".repeat(16)}:${"00".repeat(64)}`;

const email = z.string().trim().toLowerCase().pipe(z.email("Adresse email invalide.").max(200));
const nomPersonne = z.string().trim().min(1, "Indiquez votre nom.").max(100);
const motDePasse = z.string().min(10, "Le mot de passe doit faire au moins 10 caractères.").max(200);

function lire<T>(schema: z.ZodType<T>, v: unknown): T {
  const r = schema.safeParse(v);
  if (!r.success) throw new ErreurMetier(r.error.issues[0].message);
  return r.data;
}

// --- Sessions --------------------------------------------------------------------------------

async function ouvrirSession(utilisateurId: string, societeId: string) {
  const jeton = nouveauJeton();
  await prisma.session.deleteMany({ where: { expireLe: { lt: new Date() } } });
  await prisma.session.create({
    data: { jetonHash: empreinte(jeton), utilisateurId, societeId, expireLe: new Date(Date.now() + SESSION_MS) },
  });
  return jeton;
}

export async function connecter(saisieEmail: string, saisieMdp: string): Promise<string> {
  const adresse = saisieEmail.trim().toLowerCase().slice(0, 200);
  const depuis = new Date(Date.now() - 15 * 60_000);
  if ((await prisma.tentativeConnexion.count({ where: { email: adresse, le: { gt: depuis } } })) >= 10)
    throw new ErreurMetier("Trop de tentatives. Réessayez dans 15 minutes.");
  // Comptée avant la vérification, pour que des essais simultanés ne passent pas sous la limite.
  await prisma.tentativeConnexion.create({ data: { email: adresse } });

  const u = await prisma.utilisateur.findUnique({ where: { email: adresse }, include: { adhesions: { orderBy: { createdAt: "asc" } } } });
  const ok = await verifier(saisieMdp.slice(0, 200), u?.motDePasseHash ?? HASH_LEURRE);
  if (!u || !ok) throw new ErreurMetier("Email ou mot de passe incorrect.");
  if (!u.adhesions.length) throw new ErreurMetier("Votre compte n'est rattaché à aucune société.");
  await prisma.tentativeConnexion.deleteMany({ where: { OR: [{ email: adresse }, { le: { lt: new Date(Date.now() - 3600_000) } }] } });
  return ouvrirSession(u.id, u.adhesions[0].societeId);
}

export async function fermerSession(jeton: string) {
  await prisma.session.deleteMany({ where: { jetonHash: empreinte(jeton) } });
}

/** Session valide + rôle relu à chaque requête : retirer un accès prend effet immédiatement. */
export async function lireSession(jeton: string) {
  const s = await prisma.session.findUnique({
    where: { jetonHash: empreinte(jeton) },
    include: {
      societe: true,
      utilisateur: { select: { id: true, nom: true, email: true, adhesions: { include: { societe: { select: { id: true, nom: true } } }, orderBy: { createdAt: "asc" } } } },
    },
  });
  if (!s || s.expireLe < new Date()) return null;
  const adhesion = s.utilisateur.adhesions.find((a) => a.societeId === s.societeId);
  if (!adhesion) return null;
  return {
    societe: s.societe,
    utilisateur: { id: s.utilisateur.id, nom: s.utilisateur.nom, email: s.utilisateur.email },
    role: adhesion.role,
    societes: s.utilisateur.adhesions.map((a) => a.societe),
  };
}

export async function changerSociete(jeton: string, utilisateurId: string, societeId: string) {
  const a = await prisma.adhesion.findUnique({ where: { societeId_utilisateurId: { societeId, utilisateurId } } });
  if (!a) throw new ErreurMetier("Société introuvable.");
  await prisma.session.updateMany({ where: { jetonHash: empreinte(jeton), utilisateurId }, data: { societeId } });
}

// --- Création de sociétés --------------------------------------------------------------------

const schemaSociete = z.object({
  societe: z.string().trim().min(1, "Indiquez le nom de la société.").max(150),
  pays: z.enum(["MA", "FR"], "Choisissez un pays."),
});
function donneesSociete(nom: string, pays: Pays) {
  const p = PAYS_SOCIETE[pays];
  return { nom, pays, devise: p.devise, delaiPaiement: p.delai, mentionExoneration: pays === "FR" ? MENTION_FRANCHISE_FR : null };
}
export async function inscrire(saisie: unknown): Promise<string> {
  const v = lire(schemaSociete.extend({ nom: nomPersonne, email, motDePasse }), saisie);
  if (await prisma.utilisateur.findUnique({ where: { email: v.email } })) throw new ErreurMetier("Un compte existe déjà avec cet email : connectez-vous.");
  const a = await prisma.adhesion.create({
    data: {
      role: "Administrateur",
      societe: { create: donneesSociete(v.societe, v.pays) },
      utilisateur: { create: { email: v.email, nom: v.nom, motDePasseHash: await hacher(v.motDePasse) } },
    },
  });
  return ouvrirSession(a.utilisateurId, a.societeId);
}
export async function creerSociete(ctx: { role: string; utilisateurId: string }, saisie: unknown): Promise<string> {
  verifierDroit(ctx, "parametres");
  const v = lire(schemaSociete, saisie);
  const s = await prisma.societe.create({
    data: { ...donneesSociete(v.societe, v.pays), adhesions: { create: { utilisateurId: ctx.utilisateurId, role: "Administrateur" } } },
  });
  return s.id;
}

// --- Équipe ----------------------------------------------------------------------------------

type CtxEquipe = { role: string; societeId: string; utilisateurId: string };
const role = z.enum(ROLES, "Rôle invalide.");

/** Renvoie le jeton du lien d'invitation : il n'est affiché qu'une fois. */
export async function inviter(ctx: CtxEquipe, saisie: unknown): Promise<string> {
  verifierDroit(ctx, "parametres");
  const v = lire(z.object({ email, role }), saisie);
  const deja = await prisma.adhesion.count({ where: { societeId: ctx.societeId, utilisateur: { email: v.email } } });
  if (deja) throw new ErreurMetier("Cette personne fait déjà partie de la société.");
  const jeton = nouveauJeton();
  await prisma.$transaction([
    prisma.invitation.deleteMany({ where: { societeId: ctx.societeId, email: v.email, accepteeLe: null } }),
    prisma.invitation.create({
      data: { societeId: ctx.societeId, email: v.email, role: v.role, jetonHash: empreinte(jeton), expireLe: new Date(Date.now() + INVITATION_MS) },
    }),
    prisma.evenement.create({ data: { societeId: ctx.societeId, utilisateurId: ctx.utilisateurId, action: `Invitation de ${v.email} (${v.role})` } }),
  ]);
  return jeton;
}
export async function annulerInvitation(ctx: CtxEquipe, id: string) {
  verifierDroit(ctx, "parametres");
  await prisma.invitation.deleteMany({ where: { id, societeId: ctx.societeId, accepteeLe: null } });
}
export async function lireInvitation(jeton: string) {
  const i = await prisma.invitation.findUnique({ where: { jetonHash: empreinte(jeton) }, include: { societe: { select: { nom: true } } } });
  if (!i || i.accepteeLe || i.expireLe < new Date()) return null;
  const compteExiste = !!(await prisma.utilisateur.findUnique({ where: { email: i.email }, select: { id: true } }));
  return { id: i.id, email: i.email, role: i.role, societe: i.societe.nom, societeId: i.societeId, compteExiste };
}
/** Compte existant : son mot de passe est demandé. Sinon le compte est créé. */
export async function accepterInvitation(jeton: string, saisie: { nom?: unknown; motDePasse: string }): Promise<string> {
  const i = await lireInvitation(jeton);
  if (!i) throw new ErreurMetier("Cette invitation n'est plus valable.");
  let creation: { nom: string; motDePasseHash: string } | null = null;
  if (i.compteExiste) {
    // Passe par connecter() pour profiter de la limite de tentatives ; un compte sans société y est refusé.
    const u = await prisma.utilisateur.findUniqueOrThrow({ where: { email: i.email }, include: { adhesions: true } });
    if (u.adhesions.length) await fermerSession(await connecter(i.email, saisie.motDePasse));
    else if (!(await verifier(saisie.motDePasse.slice(0, 200), u.motDePasseHash))) throw new ErreurMetier("Email ou mot de passe incorrect.");
  } else {
    creation = { nom: lire(nomPersonne, saisie.nom), motDePasseHash: await hacher(lire(motDePasse, saisie.motDePasse)) };
  }
  const utilisateurId = await prisma.$transaction(async (tx) => {
    const { count } = await tx.invitation.updateMany({ where: { id: i.id, accepteeLe: null }, data: { accepteeLe: new Date() } });
    if (!count) throw new ErreurMetier("Cette invitation n'est plus valable.");
    const u = creation
      ? await tx.utilisateur.create({ data: { email: i.email, ...creation } })
      : await tx.utilisateur.findUniqueOrThrow({ where: { email: i.email } });
    await tx.adhesion.create({ data: { societeId: i.societeId, utilisateurId: u.id, role: i.role } });
    await tx.evenement.create({ data: { societeId: i.societeId, utilisateurId: u.id, action: `${i.email} a rejoint la société (${i.role})` } });
    return u.id;
  });
  return ouvrirSession(utilisateurId, i.societeId);
}

/** Change le rôle d'un membre, ou le retire si `nouveau` est null. Il reste toujours un administrateur. */
export async function modifierMembre(ctx: CtxEquipe, adhesionId: string, nouveau: string | null) {
  verifierDroit(ctx, "parametres");
  const r = nouveau === null ? null : lire(role, nouveau);
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Societe" WHERE id = ${ctx.societeId} FOR UPDATE`;
    const a = await tx.adhesion.findFirst({ where: { id: adhesionId, societeId: ctx.societeId }, include: { utilisateur: true } });
    if (!a) throw new ErreurMetier("Membre introuvable.");
    if (a.role === "Administrateur" && r !== "Administrateur") {
      const admins = await tx.adhesion.count({ where: { societeId: ctx.societeId, role: "Administrateur" } });
      if (admins <= 1) throw new ErreurMetier("La société doit garder au moins un administrateur.");
    }
    if (r) await tx.adhesion.update({ where: { id: a.id }, data: { role: r } });
    else await tx.adhesion.delete({ where: { id: a.id } });
    await tx.evenement.create({
      data: { societeId: ctx.societeId, utilisateurId: ctx.utilisateurId, action: r ? `${a.utilisateur.email} : rôle ${r}` : `${a.utilisateur.email} retiré de la société` },
    });
  });
}

// --- Mot de passe oublié ---------------------------------------------------------------------

/**
 * Renvoie le jeton à envoyer par email, ou null (compte inconnu, trop de demandes). L'appelant
 * affiche le même message dans tous les cas, pour ne pas révéler quels emails ont un compte.
 */
export async function demanderReinitialisation(saisieEmail: string): Promise<{ jeton: string; email: string } | null> {
  const adresse = saisieEmail.trim().toLowerCase().slice(0, 200);
  const u = await prisma.utilisateur.findUnique({ where: { email: adresse }, select: { id: true } });
  if (!u) return null;
  const cle = `reinitialisation:${adresse}`;
  if ((await prisma.tentativeConnexion.count({ where: { email: cle, le: { gt: new Date(Date.now() - 3600_000) } } })) >= 3) return null;
  const jeton = nouveauJeton();
  await prisma.$transaction([
    prisma.tentativeConnexion.create({ data: { email: cle } }),
    prisma.reinitialisation.deleteMany({ where: { expireLe: { lt: new Date() } } }),
    prisma.reinitialisation.create({ data: { jetonHash: empreinte(jeton), utilisateurId: u.id, expireLe: new Date(Date.now() + 3600_000) } }),
  ]);
  return { jeton, email: adresse };
}
export async function reinitialisationValide(jeton: string) {
  return !!(await prisma.reinitialisation.findFirst({ where: { jetonHash: empreinte(jeton), expireLe: { gt: new Date() } } }));
}
/** Change le mot de passe et ferme toutes les sessions ouvertes, y compris celles d'un intrus. */
export async function reinitialiser(jeton: string, nouveau: string) {
  const motDePasseHash = await hacher(lire(motDePasse, nouveau));
  await prisma.$transaction(async (tx) => {
    const where = { jetonHash: empreinte(jeton), expireLe: { gt: new Date() } };
    const r = await tx.reinitialisation.findFirst({ where });
    if (!r || !(await tx.reinitialisation.deleteMany({ where })).count) throw new ErreurMetier("Ce lien n'est plus valable. Faites une nouvelle demande.");
    const u = await tx.utilisateur.update({ where: { id: r.utilisateurId }, data: { motDePasseHash } });
    await tx.session.deleteMany({ where: { utilisateurId: u.id } });
    await tx.reinitialisation.deleteMany({ where: { utilisateurId: u.id } });
    await tx.tentativeConnexion.deleteMany({ where: { email: u.email } });
  });
}
