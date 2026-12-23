import Link from "next/link";
import { enregistrerArticle } from "@/app/actions/tiers";
import { formatTaux } from "@/lib/format";
import { NATURES, UNITES } from "@/lib/listes";
import { Formulaire } from "./formulaire";
import { boutonSecondaire, Carte, Champ, inputClass } from "./ui";

export function ArticleForm({ id = null, v = {}, taux, devise }: {
  id?: string | null; taux: number[]; devise: string;
  v?: { reference?: string; designation?: string; description?: string | null; nature?: string; unite?: string; prixHt?: string; tauxTva?: number; actif?: boolean };
}) {
  return (
    <Carte>
      <Formulaire action={enregistrerArticle.bind(null, id)} annexe={<Link href="/articles" className={boutonSecondaire}>Annuler</Link>}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Champ label="Référence"><input name="reference" required defaultValue={v.reference} className={inputClass} /></Champ>
          <Champ label="Désignation" className="sm:col-span-2"><input name="designation" required defaultValue={v.designation} className={inputClass} /></Champ>
          <Champ label="Nature"><select name="nature" defaultValue={v.nature} className={inputClass}>{NATURES.map((n) => <option key={n}>{n}</option>)}</select></Champ>
          <Champ label="Unité"><select name="unite" defaultValue={v.unite} className={inputClass}>{UNITES.map((u) => <option key={u}>{u}</option>)}</select></Champ>
          <Champ label={`Prix unitaire HT (${devise})`}><input name="prixHt" required inputMode="decimal" defaultValue={v.prixHt} className={inputClass} /></Champ>
          <Champ label="TVA"><select name="tauxTva" defaultValue={v.tauxTva} className={inputClass}>{taux.map((t) => <option key={t} value={t}>{formatTaux(t)}</option>)}</select></Champ>
          <Champ label="État"><select name="actif" defaultValue={v.actif === false ? "non" : "oui"} className={inputClass}><option value="oui">Actif</option><option value="non">Archivé</option></select></Champ>
        </div>
        <Champ label="Description" aide="Ajoutée sous la désignation quand l'article est choisi dans un document."><textarea name="description" rows={3} defaultValue={v.description ?? ""} className={inputClass} /></Champ>
      </Formulaire>
    </Carte>
  );
}
