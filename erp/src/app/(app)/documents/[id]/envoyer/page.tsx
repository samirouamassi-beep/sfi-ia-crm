import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { envoyer } from "@/app/actions/ventes";
import { Formulaire } from "@/components/formulaire";
import { boutonSecondaire, Carte, Champ, EnTete, inputClass, lienClass } from "@/components/ui";
import { centimes } from "@/lib/calculs";
import { contexte } from "@/lib/contexte";
import { courrierDocument, courrierRelance } from "@/lib/courriers";
import { permissionDocument } from "@/lib/droits";
import { emailConfigure } from "@/lib/email";
import { formatMontant } from "@/lib/format";

export const metadata = { title: "Envoyer par email" };

export default async function Page({ params, searchParams }: PageProps<"/documents/[id]/envoyer">) {
  const ctx = await contexte();
  const { id } = await params;
  const doc = await ctx.base.document.findFirst({ where: { id }, include: { client: { select: { nom: true, email: true } }, relances: { select: { id: true } } } });
  if (!doc) notFound();
  if (!doc.numero || !emailConfigure() || !ctx.peut(permissionDocument(doc.type))) redirect(`/documents/${id}`);
  const relance = doc.type === "FACTURE" && (await searchParams).relance === "1";
  const signature = { utilisateur: ctx.utilisateur.nom, societe: ctx.societe.nom };
  const m = (v: { toString(): string }) => formatMontant(centimes(v), ctx.societe.devise);
  const c = relance
    ? courrierRelance({ ...doc, dejaRelancee: doc.relances.length, resteDu: m(doc.solde) }, signature)
    : courrierDocument({ ...doc, total: m(doc.totalTtc) }, signature);
  return (
    <>
      <EnTete titre={relance ? `Relancer la facture ${doc.numero}` : `Envoyer ${doc.numero}`} sousTitre={doc.client.nom} />
      <Carte className="max-w-2xl">
        <Formulaire action={envoyer.bind(null, id, relance)} bouton="Envoyer" annexe={<Link href={relance ? "/relances" : `/documents/${id}`} className={boutonSecondaire}>Annuler</Link>}>
          <Champ label="Destinataire" aide={doc.client.email ? undefined : "Ce client n'a pas d'email dans sa fiche."}><input name="a" type="email" required defaultValue={doc.client.email ?? ""} className={inputClass} /></Champ>
          <Champ label="Objet"><input name="sujet" required maxLength={200} defaultValue={c.sujet} className={inputClass} /></Champ>
          <Champ label="Message"><textarea name="message" required rows={13} maxLength={5000} defaultValue={c.message} className={inputClass} /></Champ>
          <p className="text-sm text-slate-600">Pièce jointe : <a href={`/documents/${id}/pdf`} target="_blank" className={lienClass}>{doc.numero}.pdf</a>. Les réponses arriveront à {ctx.societe.email ?? ctx.utilisateur.email}.</p>
        </Formulaire>
      </Carte>
    </>
  );
}
