"use client";

import Link from "next/link";
import { useState } from "react";
import { enregistrerDocument } from "@/app/actions/ventes";
import { calculerTotaux } from "@/lib/calculs";
import { formatMontant, formatTaux } from "@/lib/format";
import { NATURES, UNITES, type TypeDocument } from "@/lib/listes";
import { Formulaire } from "./formulaire";
import { boutonSecondaire, Carte, Champ, inputClass, lienClass } from "./ui";

export type LigneForm = { articleId: string | null; designation: string; nature: string; unite: string; quantite: string; prixHt: string; remise: string; tauxTva: string };
export type ValeursDocument = {
  clientId: string; objet: string; referenceClient: string; dateLivraison: string; delaiJours: number | ""; motifExoneration: string; notes: string; lignes: LigneForm[];
};
type Props = {
  type: TypeDocument; id: string | null; valeurs: ValeursDocument; clientImpose: boolean; annuler: string; devise: string; taux: number[]; franchise: boolean;
  clients: { id: string; nom: string; delai: number }[];
  articles: { id: string; reference: string; designation: string; description: string | null; nature: string; unite: string; prixHt: string; tauxTva: string }[];
};

const propre = (v: string) => v.trim().replace(",", ".").replace(/\s/g, "");
/** Pendant la frappe, une valeur incomplète compte pour zéro ; le serveur, lui, la refusera. */
const chiffre = (v: string) => (/^-?\d+(\.\d*)?$/.test(propre(v)) ? propre(v) : "0");

export function DocumentForm({ type, id, valeurs, clientImpose, annuler, devise, taux, franchise, clients, articles }: Props) {
  const [cle, setCle] = useState(valeurs.lignes.length);
  const [lignes, setLignes] = useState(() => valeurs.lignes.map((l, i) => ({ ...l, cle: i })));
  const [delai, setDelai] = useState(String(valeurs.delaiJours));

  const modifier = (c: number, champs: Partial<LigneForm>) => setLignes((ls) => ls.map((l) => (l.cle === c ? { ...l, ...champs } : l)));
  const ajouter = () => {
    setLignes((ls) => [...ls, { cle, articleId: null, designation: "", nature: "Service", unite: "unité", quantite: "1", prixHt: "", remise: "0", tauxTva: String(taux[0]) }]);
    setCle(cle + 1);
  };
  const choisir = (c: number, articleId: string) => {
    const a = articles.find((x) => x.id === articleId);
    modifier(c, a ? { articleId, designation: a.description ? `${a.designation}\n${a.description}` : a.designation, nature: a.nature, unite: a.unite, prixHt: a.prixHt, tauxTva: a.tauxTva } : { articleId: null });
  };

  const t = calculerTotaux(lignes.map((l) => ({ quantite: chiffre(l.quantite), prixHt: chiffre(l.prixHt), remise: chiffre(l.remise), tauxTva: l.tauxTva })));
  const m = (c: number) => formatMontant(c, devise);
  const petit = `${inputClass} mt-0! px-2! py-1.5!`;
  const exonere = !franchise && lignes.some((l) => Number(l.tauxTva) === 0);

  return (
    <Formulaire action={enregistrerDocument.bind(null, type, id)} bouton="Enregistrer le brouillon" annexe={<Link href={annuler} className={boutonSecondaire}>Annuler</Link>}>
      <input type="hidden" name="lignes" value={JSON.stringify(lignes.map(({ cle: _cle, ...l }) => (void _cle, l)))} />
      <Carte>
        <div className="grid gap-4 sm:grid-cols-3">
          <Champ label="Client" className="sm:col-span-2" aide={clientImpose ? "Repris du document d'origine." : undefined}>
            {clientImpose && <input type="hidden" name="clientId" value={valeurs.clientId} />}
            <select name={clientImpose ? undefined : "clientId"} required disabled={clientImpose} defaultValue={valeurs.clientId} className={inputClass}
              onChange={(e) => { const c = clients.find((x) => x.id === e.target.value); if (c && type !== "DEVIS") setDelai(String(c.delai)); }}>
              <option value="">Choisir un client</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
          </Champ>
          {type === "AVOIR" ? <input type="hidden" name="delaiJours" value="0" /> : (
            <Champ label={type === "DEVIS" ? "Validité (jours)" : "Délai de paiement (jours)"}>
              <input name="delaiJours" type="number" min={0} max={365} required value={delai} onChange={(e) => setDelai(e.target.value)} className={inputClass} />
            </Champ>
          )}
          <Champ label="Objet" className="sm:col-span-3"><input name="objet" maxLength={200} defaultValue={valeurs.objet} className={inputClass} /></Champ>
          <Champ label="Référence du client" aide="Bon de commande, numéro de marché…"><input name="referenceClient" maxLength={100} defaultValue={valeurs.referenceClient} className={inputClass} /></Champ>
          {type !== "DEVIS" && type !== "AVOIR" && (
            <Champ label="Date de livraison ou de prestation" aide={type === "FACTURE" ? "À défaut, la date d'émission." : undefined}>
              <input name="dateLivraison" type="date" defaultValue={valeurs.dateLivraison} className={inputClass} />
            </Champ>
          )}
        </div>
      </Carte>

      <Carte titre="Lignes">
        <div className="space-y-3">
          {lignes.map((l, i) => (
            <fieldset key={l.cle} className="rounded-lg border border-slate-200 p-3">
              <legend className="sr-only">Ligne {i + 1}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-12">
                <select aria-label="Article" value={l.articleId ?? ""} onChange={(e) => choisir(l.cle, e.target.value)} className={`${petit} col-span-2 sm:col-span-4`}>
                  <option value="">Ligne libre</option>
                  {articles.map((a) => <option key={a.id} value={a.id}>{a.reference} – {a.designation}</option>)}
                </select>
                <textarea aria-label="Désignation" placeholder="Désignation" required rows={Math.max(1, l.designation.split("\n").length)} value={l.designation} onChange={(e) => modifier(l.cle, { designation: e.target.value })} className={`${petit} col-span-2 sm:col-span-8`} />
                {([["quantite", "Quantité", ""], ["prixHt", "Prix HT", "sm:col-span-2"], ["remise", "Remise %", ""]] as const).map(([nom, label, largeur]) => (
                  <label key={nom} className={`text-xs text-slate-500 ${largeur}`}>{label}
                    <input inputMode="decimal" required value={l[nom]} onChange={(e) => modifier(l.cle, { [nom]: e.target.value })} className={`${petit} text-right`} />
                  </label>
                ))}
                <label className="text-xs text-slate-500 sm:col-span-2">Unité
                  <select value={l.unite} onChange={(e) => modifier(l.cle, { unite: e.target.value })} className={petit}>{[...new Set([...UNITES, l.unite])].map((u) => <option key={u}>{u}</option>)}</select>
                </label>
                <label className="text-xs text-slate-500 sm:col-span-2">Nature
                  <select value={l.nature} onChange={(e) => modifier(l.cle, { nature: e.target.value })} className={petit}>{NATURES.map((n) => <option key={n}>{n}</option>)}</select>
                </label>
                <label className="text-xs text-slate-500 sm:col-span-2">TVA
                  <select value={Number(l.tauxTva)} onChange={(e) => modifier(l.cle, { tauxTva: e.target.value })} className={petit}>{[...new Set([...taux, Number(l.tauxTva)])].map((x) => <option key={x} value={x}>{formatTaux(x)}</option>)}</select>
                </label>
                <div className="col-span-2 flex items-end justify-between gap-2 sm:flex-col sm:justify-end sm:gap-0.5">
                  <span className="text-sm font-medium tabular-nums">{m(t.lignes[i])}</span>
                  <button type="button" onClick={() => setLignes((ls) => ls.filter((x) => x.cle !== l.cle))} className="text-xs text-red-700 hover:underline">Retirer</button>
                </div>
              </div>
            </fieldset>
          ))}
          <button type="button" onClick={ajouter} className={`text-sm ${lienClass}`}>Ajouter une ligne</button>
        </div>
        <dl className="ml-auto mt-4 max-w-xs space-y-1 border-t border-slate-200 pt-3 text-sm tabular-nums">
          <div className="flex justify-between"><dt>Total HT</dt><dd>{m(t.ht)}</dd></div>
          {t.ventilation.map((v) => <div key={v.taux} className="flex justify-between text-slate-600"><dt>TVA {formatTaux(v.taux)}</dt><dd>{m(v.tva)}</dd></div>)}
          <div className="flex justify-between text-base font-semibold"><dt>Total TTC</dt><dd>{m(t.ttc)}</dd></div>
        </dl>
      </Carte>

      <Carte>
        <div className="space-y-4">
          {exonere ? (
            <Champ label="Motif d'exonération de TVA" aide="Imprimé sur le document. Obligatoire dès qu'une ligne est à 0 %."><input name="motifExoneration" maxLength={300} defaultValue={valeurs.motifExoneration} className={inputClass} /></Champ>
          ) : <input type="hidden" name="motifExoneration" value="" />}
          <Champ label="Notes imprimées sur le document"><textarea name="notes" rows={3} maxLength={2000} defaultValue={valeurs.notes} className={inputClass} /></Champ>
        </div>
      </Carte>
    </Formulaire>
  );
}
