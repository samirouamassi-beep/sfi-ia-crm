import { notFound, redirect } from "next/navigation";
import { DocumentForm } from "@/components/document-form";
import { EnTete } from "@/components/ui";
import { contexte } from "@/lib/contexte";
import { iso } from "@/lib/dates";
import { donneesEditeur } from "@/lib/donnees-formulaire";
import { permissionDocument } from "@/lib/droits";
import { TYPES_DOCUMENT, type TypeDocument } from "@/lib/listes";

export const metadata = { title: "Modifier le brouillon" };

export default async function Page({ params }: PageProps<"/documents/[id]/modifier">) {
  const ctx = await contexte();
  const { id } = await params;
  const doc = await ctx.base.document.findFirst({ where: { id }, include: { lignes: { orderBy: { ordre: "asc" } } } });
  if (!doc) notFound();
  if (doc.statut !== "Brouillon" || !ctx.peut(permissionDocument(doc.type))) redirect(`/documents/${id}`);
  const type = doc.type as TypeDocument;
  return (
    <>
      <EnTete titre={`${TYPES_DOCUMENT[type].nom} en brouillon`} />
      <DocumentForm {...(await donneesEditeur(ctx.base, ctx.societe, doc.clientId))} type={type} id={id} clientImpose={!!doc.origineId} annuler={`/documents/${id}`} valeurs={{
        clientId: doc.clientId, objet: doc.objet ?? "", referenceClient: doc.referenceClient ?? "", dateLivraison: iso(doc.dateLivraison),
        delaiJours: doc.delaiJours, motifExoneration: doc.motifExoneration ?? "", notes: doc.notes ?? "",
        lignes: doc.lignes.map((l) => ({
          articleId: l.articleId, designation: l.designation, nature: l.nature, unite: l.unite, quantite: l.quantite.toString(),
          prixHt: l.prixHt.toFixed(2), remise: l.remise.toString(), tauxTva: String(Number(l.tauxTva)),
        })),
      }} />
    </>
  );
}
