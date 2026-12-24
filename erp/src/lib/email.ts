// Envoi d'emails par SMTP : Gmail pour commencer, n'importe quel service (Resend, Brevo…) ensuite,
// uniquement par variables d'environnement.
import nodemailer from "nodemailer";
import { ErreurMetier } from "./droits";
import { MARQUE } from "./marque";

function reglages() {
  const { SMTP_HOTE, SMTP_PORT, SMTP_UTILISATEUR, SMTP_MOT_DE_PASSE, EMAIL_EXPEDITEUR } = process.env;
  if (!SMTP_HOTE || !SMTP_UTILISATEUR || !SMTP_MOT_DE_PASSE) return null;
  const port = Number(SMTP_PORT || 465);
  const local = SMTP_HOTE === "localhost" || SMTP_HOTE === "127.0.0.1";
  return {
    expediteur: EMAIL_EXPEDITEUR || SMTP_UTILISATEUR,
    transport: {
      host: SMTP_HOTE, port, secure: port === 465, requireTLS: !local,
      // Google affiche ses mots de passe d'application en quatre groupes : les espaces sont à ignorer.
      auth: { user: SMTP_UTILISATEUR, pass: SMTP_HOTE.endsWith("gmail.com") ? SMTP_MOT_DE_PASSE.replace(/\s/g, "") : SMTP_MOT_DE_PASSE },
      connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
    },
  };
}
export const emailConfigure = () => reglages() !== null;

export type Email = { a: string; sujet: string; texte: string; nom?: string; repondreA?: string | null; pieces?: { filename: string; content: Buffer }[] };

export async function envoyerEmail(e: Email) {
  const r = reglages();
  if (!r) throw new ErreurMetier("L'envoi d'emails n'est pas configuré.");
  try {
    await nodemailer.createTransport(r.transport).sendMail({
      from: { name: e.nom ?? MARQUE.nom, address: r.expediteur },
      to: { name: "", address: e.a },
      replyTo: e.repondreA ? { name: e.nom ?? "", address: e.repondreA } : undefined,
      subject: e.sujet, text: e.texte, attachments: e.pieces,
      disableFileAccess: true, disableUrlAccess: true,
    });
  } catch (erreur) {
    const code = (erreur as { code?: string }).code;
    console.error("Envoi d'email impossible", code, (erreur as { responseCode?: number }).responseCode);
    if (code === "EAUTH") throw new ErreurMetier("Le serveur d'envoi refuse les identifiants : vérifiez SMTP_UTILISATEUR et SMTP_MOT_DE_PASSE.");
    if (code === "EENVELOPE") throw new ErreurMetier("L'adresse du destinataire est refusée par le serveur d'envoi.");
    throw new ErreurMetier("L'email n'a pas pu être envoyé. Réessayez dans quelques minutes.");
  }
}

/**
 * Adresse du site pour les liens envoyés par email. Jamais déduite de la requête : un en-tête Host
 * falsifié enverrait sinon un vrai lien de réinitialisation vers un site pirate.
 */
export function urlApplication(chemin: string): string {
  const base = process.env.URL_APPLICATION
    || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
    || (process.env.NODE_ENV !== "production" && "http://localhost:3000");
  if (!base) throw new Error("URL_APPLICATION manquante");
  return new URL(chemin, base).toString();
}
