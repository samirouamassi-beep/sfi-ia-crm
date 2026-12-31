import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { prisma } from "./db";
import { ErreurMetier, lire } from "./erreurs";

const SESSION_MS = 30 * 24 * 3600_000;
export const SESSION_SECONDES = SESSION_MS / 1000;

const empreinte = (jeton: string) => createHash("sha256").update(jeton).digest("hex");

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
  return timingSafeEqual(await deriver(motDePasse, Buffer.from(sel, "hex")), Buffer.from(cle, "hex"));
}
const HASH_LEURRE = `${"00".repeat(16)}:${"00".repeat(64)}`;

export const telephone = z.string().transform((v) => v.replace(/[\s.()-]/g, "")).pipe(z.string().regex(/^\+?\d{9,15}$/, "Numéro de téléphone invalide."));
const schemaInscription = z.object({
  nom: z.string().trim().min(1, "Indiquez votre nom.").max(100),
  email: z.string().trim().toLowerCase().pipe(z.email("Adresse email invalide.").max(200)),
  telephone,
  motDePasse: z.string().min(10, "Le mot de passe doit faire au moins 10 caractères.").max(200),
});

async function ouvrirSession(utilisateurId: string) {
  const jeton = randomBytes(32).toString("base64url");
  await prisma.session.deleteMany({ where: { expireLe: { lt: new Date() } } });
  await prisma.session.create({ data: { jetonHash: empreinte(jeton), utilisateurId, expireLe: new Date(Date.now() + SESSION_MS) } });
  return jeton;
}

export async function inscrire(saisie: unknown): Promise<string> {
  const { motDePasse, ...v } = lire(schemaInscription, saisie);
  if (await prisma.utilisateur.findUnique({ where: { email: v.email } })) throw new ErreurMetier("Un compte existe déjà avec cet email : connectez-vous.");
  const u = await prisma.utilisateur.create({ data: { ...v, motDePasseHash: await hacher(motDePasse) } });
  return ouvrirSession(u.id);
}

export async function connecter(saisieEmail: string, motDePasse: string): Promise<string> {
  const email = saisieEmail.trim().toLowerCase().slice(0, 200);
  const depuis = new Date(Date.now() - 15 * 60_000);
  if ((await prisma.tentativeConnexion.count({ where: { email, le: { gt: depuis } } })) >= 10)
    throw new ErreurMetier("Trop de tentatives. Réessayez dans 15 minutes.");
  // Comptée avant la vérification, pour que des essais simultanés ne passent pas sous la limite.
  await prisma.tentativeConnexion.create({ data: { email } });
  const u = await prisma.utilisateur.findUnique({ where: { email } });
  const ok = await verifier(motDePasse.slice(0, 200), u?.motDePasseHash ?? HASH_LEURRE);
  if (!u || !ok) throw new ErreurMetier("Email ou mot de passe incorrect.");
  await prisma.tentativeConnexion.deleteMany({ where: { OR: [{ email }, { le: { lt: new Date(Date.now() - 3600_000) } }] } });
  return ouvrirSession(u.id);
}

export async function fermerSession(jeton: string) {
  await prisma.session.deleteMany({ where: { jetonHash: empreinte(jeton) } });
}

export async function lireSession(jeton: string) {
  const s = await prisma.session.findUnique({
    where: { jetonHash: empreinte(jeton) },
    include: { utilisateur: { select: { id: true, nom: true, email: true, telephone: true, admin: true, commerce: true } } },
  });
  return s && s.expireLe > new Date() ? s.utilisateur : null;
}

/**
 * Suppression à la demande de la personne. Les réservations passées restent dans les chiffres des
 * commerces, mais le compte est vidé de toute donnée personnelle et ne peut plus servir.
 */
export async function supprimerCompte(id: string, motDePasse: string) {
  const u = await prisma.utilisateur.findUniqueOrThrow({ where: { id }, include: { commerce: { select: { id: true } } } });
  if (!(await verifier(motDePasse.slice(0, 200), u.motDePasseHash))) throw new ErreurMetier("Mot de passe incorrect.");
  const aHonorer = await prisma.reservation.count({
    where: { statut: "RESERVEE", panier: { retraitFin: { gt: new Date() } }, OR: [{ clientId: id }, { panier: { commerce: { proprietaireId: id } } }] },
  });
  if (aHonorer) throw new ErreurMetier("Des réservations sont en cours : honorez-les ou annulez-les avant de supprimer le compte.");
  await prisma.$transaction([
    prisma.session.deleteMany({ where: { utilisateurId: id } }),
    prisma.tentativeConnexion.deleteMany({ where: { email: u.email } }),
    prisma.panier.updateMany({ where: { commerce: { proprietaireId: id } }, data: { statut: "RETIRE" } }),
    prisma.commerce.updateMany({ where: { proprietaireId: id }, data: { statut: "SUSPENDU", telephone: "", latitude: null, longitude: null } }),
    prisma.utilisateur.update({ where: { id }, data: { email: `supprime-${id}`, nom: "Compte supprimé", telephone: "", admin: false, motDePasseHash: HASH_LEURRE } }),
  ]);
}
