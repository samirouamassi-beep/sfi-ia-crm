import { notFound } from "next/navigation";
import { DocumentForm } from "@/components/document-form";
import { EnTete } from "@/components/ui";
import { exiger } from "@/lib/contexte";
import { donneesEditeur } from "@/lib/donnees-formulaire";
import { permissionDocument } from "@/lib/droits";
import { typeDepuisSegment, TYPES_DOCUMENT } from "@/lib/listes";

export const metadata = { title: "Nouveau document" };

export default async function Page({ params, searchParams }: PageProps<"/ventes/[type]/nouveau">) {
  const segment = (await params).type;
  const type = typeDepuisSegment(segment);
  if (!type || type === "AVOIR") notFound();
  const ctx = await exiger(permissionDocument(type));
  const d = await donneesEditeur(ctx.base, ctx.societe);
  const { client: demande } = await searchParams;
  const client = d.clients.find((c) => c.id === demande);
  return (
    <>
      <EnTete titre={type === "DEVIS" ? "Nouveau devis" : `Nouvelle ${TYPES_DOCUMENT[type].nom.toLowerCase()}`} sousTitre="Le numéro est attribué à la validation." />
      <DocumentForm {...d} type={type} id={null} clientImpose={false} annuler={`/ventes/${segment}`} valeurs={{
        clientId: client?.id ?? "", objet: "", referenceClient: "", dateLivraison: "", motifExoneration: "", notes: "",
        delaiJours: type === "DEVIS" ? 30 : (client?.delai ?? ctx.societe.delaiPaiement),
        lignes: [{ articleId: null, designation: "", nature: "Service", unite: "unité", quantite: "1", prixHt: "", remise: "0", tauxTva: String(d.taux[0]) }],
      }} />
    </>
  );
}
