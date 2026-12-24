// PDF d'un document et envoi par email au client.
import { z } from "zod";
import { basePour } from "./db";
import { ErreurMetier, permissionDocument, verifierDroit } from "./droits";
import { emailConfigure, envoyerEmail } from "./email";
import { genererPdf } from "./pdf";
import { enregistrerRelance, identiteAcheteur, identiteVendeur, verifierRelance, type Acheteur, type Ctx, type Vendeur } from "./ventes";

/** Plafond par société sur 24 h : protège la réputation (et le quota) de l'expéditeur commun. */
export const PLAFOND_QUOTIDIEN = 100;

export async function pdfDuDocument(societeId: string, id: string) {
  const base = basePour(societeId);
  const doc = await base.document.findFirst({
    where: { id },
    include: { client: true, societe: true, lignes: { orderBy: { ordre: "asc" } }, origine: { select: { numero: true, dateEmission: true, type: true } } },
  });
  if (!doc) return null;
  const pdf = await genererPdf(doc, (doc.vendeur as Vendeur | null) ?? identiteVendeur(doc.societe), (doc.acheteur as Acheteur | null) ?? identiteAcheteur(doc.client));
  return { doc, pdf, nom: `${doc.numero ?? "brouillon"}.pdf` };
}

const schema = z.object({
  a: z.string().trim().pipe(z.email("Adresse email du destinataire invalide.").max(200)),
  sujet: z.string().trim().min(1, "Indiquez un objet.").max(200),
  message: z.string().trim().min(1, "Écrivez un message.").max(5000),
});

export async function envoyerDocument(ctx: Ctx & { email: string }, id: string, saisie: unknown, relance: boolean) {
  if (!emailConfigure()) throw new ErreurMetier("L'envoi d'emails n'est pas configuré.");
  const lu = schema.safeParse(saisie);
  if (!lu.success) throw new ErreurMetier(lu.error.issues[0].message);
  const r = await pdfDuDocument(ctx.societeId, id);
  if (!r) throw new ErreurMetier("Document introuvable.");
  verifierDroit(ctx, permissionDocument(r.doc.type));
  if (!r.doc.numero) throw new ErreurMetier("Validez le document avant de l'envoyer.");
  if (relance) verifierRelance(ctx, r.doc);

  const base = basePour(ctx.societeId);
  const envoyes = await base.evenement.count({ where: { action: { startsWith: "Email envoyé" }, le: { gt: new Date(Date.now() - 86_400_000) } } });
  if (envoyes >= PLAFOND_QUOTIDIEN) throw new ErreurMetier(`Limite de ${PLAFOND_QUOTIDIEN} emails par jour atteinte.`);

  await envoyerEmail({
    a: lu.data.a, sujet: lu.data.sujet, texte: lu.data.message, nom: r.doc.societe.nom, repondreA: r.doc.societe.email ?? ctx.email,
    pieces: [{ filename: r.nom, content: r.pdf }],
  });
  await base.evenement.create({ data: { societeId: ctx.societeId, utilisateurId: ctx.utilisateurId, documentId: id, action: `Email envoyé à ${lu.data.a} : ${lu.data.sujet}` } });
  if (relance) await enregistrerRelance(ctx, id);
}
