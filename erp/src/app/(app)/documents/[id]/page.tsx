import Link from "next/link";
import { notFound } from "next/navigation";
import * as actions from "@/app/actions/ventes";
import { BoutonAction, Formulaire } from "@/components/formulaire";
import { statutAffiche, TableDocuments } from "@/components/table-documents";
import { Badge, boutonDanger, boutonPrincipal, boutonSecondaire, Carte, Champ, droite, EnTete, inputClass, lienClass, tdClass, thClass } from "@/components/ui";
import { calculerTotaux, centimes, enDecimal } from "@/lib/calculs";
import { contexte } from "@/lib/contexte";
import { formatDate, iso } from "@/lib/dates";
import { emailConfigure } from "@/lib/email";
import { permissionDocument } from "@/lib/droits";
import { formatMontant, formatQuantite, formatTaux } from "@/lib/format";
import { MODES_REGLEMENT, PAYS_SOCIETE, TYPES_DOCUMENT, type Pays, type TypeDocument } from "@/lib/listes";
import { transitionsPossibles } from "@/lib/ventes";

export async function generateMetadata({ params }: PageProps<"/documents/[id]">) {
  const { base } = await contexte();
  const d = await base.document.findFirst({ where: { id: (await params).id }, select: { numero: true } });
  return { title: d?.numero ?? "Brouillon" };
}

export default async function Page({ params }: PageProps<"/documents/[id]">) {
  const ctx = await contexte();
  const { id } = await params;
  const doc = await ctx.base.document.findFirst({
    where: { id },
    include: {
      client: { select: { nom: true } },
      lignes: { orderBy: { ordre: "asc" } },
      origine: { select: { id: true, numero: true, type: true } },
      derives: { include: { client: { select: { nom: true } } }, orderBy: { createdAt: "asc" } },
      reglements: { orderBy: { date: "asc" } },
      relances: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!doc) notFound();
  const evenements = await ctx.base.evenement.findMany({ where: { documentId: id }, include: { utilisateur: { select: { nom: true } } }, orderBy: { le: "desc" }, take: 30 });

  const type = doc.type as TypeDocument;
  const t = TYPES_DOCUMENT[type];
  const devise = ctx.societe.devise;
  const m = (c: number) => formatMontant(c, devise);
  const ecrire = ctx.peut(permissionDocument(type));
  const compta = ctx.peut("factures");
  const brouillon = doc.statut === "Brouillon";
  const statut = statutAffiche(doc, ctx.aujourdhui);
  const totaux = calculerTotaux(doc.lignes);
  const solde = centimes(doc.solde);
  const fiscal = type === "FACTURE" || type === "AVOIR";
  const aCommande = doc.derives.some((d) => d.type === "COMMANDE" && d.statut !== "Annulée");
  const aFacture = doc.derives.some((d) => d.type === "FACTURE" && !d.acompte);
  const facturable = compta && ((type === "COMMANDE" && doc.statut === "Confirmée") || (type === "DEVIS" && doc.statut === "Accepté" && !aCommande && !aFacture));
  const infos: [string, React.ReactNode][] = [
    ["Client", <Link key="c" href={`/clients/${doc.clientId}`} className={lienClass}>{doc.client.nom}</Link>],
    ["Issu de", doc.origine && <Link key="o" href={`/documents/${doc.origine.id}`} className={lienClass}>{TYPES_DOCUMENT[doc.origine.type as TypeDocument].nom} {doc.origine.numero}</Link>],
    ["Date d'émission", doc.dateEmission && formatDate(doc.dateEmission)],
    [type === "DEVIS" ? "Valable jusqu'au" : "Échéance", doc.dateEcheance ? formatDate(doc.dateEcheance) : type !== "AVOIR" && `${doc.delaiJours} jours`],
    ["Livraison ou prestation", doc.dateLivraison && formatDate(doc.dateLivraison)],
    ["Référence du client", doc.referenceClient],
    ["Exonération de TVA", doc.motifExoneration],
    ["Notes", doc.notes],
  ];
  const libelleStatut: Record<string, string> = { Accepté: "Marquer accepté", Refusé: "Marquer refusé", Envoyé: "Rouvrir", Annulée: "Annuler la commande" };

  return (
    <>
      <EnTete
        titre={<span className="flex flex-wrap items-center gap-2">{doc.acompte ? "Facture d'acompte" : t.nom} {doc.numero ?? ""} <Badge>{statut}</Badge></span>}
        sousTitre={doc.objet}
        actions={<>
          <a href={`/documents/${id}/pdf`} target="_blank" className={boutonSecondaire}>{brouillon ? "Aperçu PDF" : "PDF"}</a>
          {ecrire && !brouillon && emailConfigure() && <Link href={`/documents/${id}/envoyer`} className={boutonSecondaire}>Envoyer par email</Link>}
          {ecrire && brouillon && <>
            <Link href={`/documents/${id}/modifier`} className={boutonSecondaire}>Modifier</Link>
            <BoutonAction action={actions.supprimer.bind(null, id)} className={boutonDanger} confirmation="Supprimer ce brouillon ?">Supprimer</BoutonAction>
            <BoutonAction action={actions.valider.bind(null, id)} className={boutonPrincipal} confirmation={fiscal ? `Valider ${t.article} ? Un numéro définitif sera attribué et le document ne pourra plus être modifié ni supprimé.` : undefined}>Valider</BoutonAction>
          </>}
          {ecrire && transitionsPossibles(type, doc.statut).filter((s) => !(["Refusé", "Annulée"].includes(s) && (aCommande || aFacture))).map((s) => (
            <BoutonAction key={s} action={actions.changerStatut.bind(null, id, s)} className={s === "Accepté" ? boutonPrincipal : boutonSecondaire} confirmation={s === "Annulée" ? "Annuler cette commande ?" : undefined}>{libelleStatut[s]}</BoutonAction>
          ))}
          {type === "DEVIS" && doc.statut === "Accepté" && ctx.peut("ventes") && !aCommande && !aFacture && <BoutonAction action={actions.commander.bind(null, id)} className={boutonPrincipal}>Créer la commande</BoutonAction>}
          {facturable && <BoutonAction action={actions.facturer.bind(null, id)} className={type === "COMMANDE" ? boutonPrincipal : boutonSecondaire}>{type === "COMMANDE" && doc.derives.some((d) => d.acompte) ? "Facturer le solde" : "Facturer"}</BoutonAction>}
          {type === "FACTURE" && !brouillon && compta && <BoutonAction action={actions.creerAvoir.bind(null, id)} className={boutonSecondaire}>Créer un avoir</BoutonAction>}
        </>}
      />

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Carte titre="Lignes">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-slate-200"><th className={thClass}>Désignation</th><th className={`${thClass} text-right!`}>Quantité</th><th className={`${thClass} text-right!`}>Prix HT</th><th className={`${thClass} text-right!`}>TVA</th><th className={`${thClass} text-right!`}>Total HT</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {doc.lignes.map((l) => (
                    <tr key={l.id}>
                      <td className={`${tdClass} whitespace-pre-line`}>{l.designation}</td>
                      <td className={`${tdClass} ${droite}`}>{formatQuantite(Number(l.quantite))} {l.unite}</td>
                      <td className={`${tdClass} ${droite}`}>{m(centimes(l.prixHt))}{Number(l.remise) > 0 && <div className="text-xs text-slate-500">remise {formatTaux(Number(l.remise))}</div>}</td>
                      <td className={`${tdClass} ${droite}`}>{formatTaux(Number(l.tauxTva))}</td>
                      <td className={`${tdClass} ${droite}`}>{m(centimes(l.totalHt))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="ml-auto mt-3 max-w-xs space-y-1 border-t border-slate-200 pt-3 text-sm tabular-nums">
              <div className="flex justify-between"><dt>Total HT</dt><dd>{m(totaux.ht)}</dd></div>
              {totaux.ventilation.map((v) => <div key={v.taux} className="flex justify-between text-slate-600"><dt>TVA {formatTaux(v.taux)}</dt><dd>{m(v.tva)}</dd></div>)}
              <div className="flex justify-between text-base font-semibold"><dt>Total TTC</dt><dd>{m(totaux.ttc)}</dd></div>
              {type === "FACTURE" && !brouillon && <div className="flex justify-between border-t border-slate-200 pt-1 font-medium"><dt>{solde < 0 ? "À rembourser" : "Reste dû"}</dt><dd>{m(Math.abs(solde))}</dd></div>}
            </dl>
          </Carte>
          {doc.derives.length > 0 && <Carte titre="Documents liés"><TableDocuments documents={doc.derives} aujourdhui={ctx.aujourdhui} devise={devise} avecType sansClient /></Carte>}
        </div>

        <div className="space-y-4">
          <Carte titre="Informations">
            <dl className="space-y-2 text-sm">{infos.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd className="whitespace-pre-line break-words">{v}</dd></div>)}</dl>
          </Carte>

          {type === "COMMANDE" && facturable && (
            <Carte titre="Facturer un acompte">
              <Formulaire action={actions.facturerAcompte.bind(null, id)} bouton="Créer la facture d'acompte" boutonClass={boutonSecondaire}>
                <Champ label="Part de la commande (%)"><input name="pourcentage" required inputMode="decimal" defaultValue="30" className={inputClass} /></Champ>
              </Formulaire>
            </Carte>
          )}

          {type === "FACTURE" && !brouillon && (
            <Carte titre="Règlements">
              {doc.reglements.length === 0 && <p className="text-sm text-slate-500">Aucun règlement enregistré.</p>}
              <ul className="space-y-2 text-sm">
                {doc.reglements.map((r) => (
                  <li key={r.id} className="flex items-start justify-between gap-2">
                    <span>{formatDate(r.date)}, {r.mode}{r.reference && <span className="block text-xs text-slate-500">{r.reference}</span>}</span>
                    <span className="text-right tabular-nums">{m(centimes(r.montant))}
                      {compta && <BoutonAction action={actions.annulerReglement.bind(null, r.id)} className="text-xs text-red-700 hover:underline" confirmation="Annuler ce règlement ?">Annuler</BoutonAction>}
                    </span>
                  </li>
                ))}
              </ul>
              {compta && solde !== 0 && (
                <div className="mt-4 border-t border-slate-200 pt-4">
                  <Formulaire key={solde} action={actions.enregistrerReglement.bind(null, id)} bouton={solde < 0 ? "Enregistrer le remboursement" : "Enregistrer le règlement"}>
                    <div className="grid grid-cols-2 gap-3">
                      <Champ label="Date"><input name="date" type="date" required defaultValue={iso(ctx.aujourdhui)} max={iso(ctx.aujourdhui)} className={inputClass} /></Champ>
                      <Champ label={`Montant (${devise})`}><input name="montant" required inputMode="decimal" defaultValue={enDecimal(Math.abs(solde))} className={inputClass} /></Champ>
                      <Champ label="Mode"><select name="mode" className={inputClass}>{MODES_REGLEMENT.map((x) => <option key={x}>{x}</option>)}</select></Champ>
                      <Champ label="Référence"><input name="reference" maxLength={100} className={inputClass} /></Champ>
                    </div>
                  </Formulaire>
                </div>
              )}
            </Carte>
          )}

          <Carte titre="Historique">
            <ul className="space-y-2 text-sm">
              {evenements.map((e) => (
                <li key={e.id}>{e.action}<span className="block text-xs text-slate-500">{e.utilisateur?.nom ?? "Compte supprimé"}, {new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: PAYS_SOCIETE[ctx.societe.pays as Pays].fuseau }).format(e.le)}</span></li>
              ))}
            </ul>
          </Carte>
        </div>
      </div>
    </>
  );
}
