import { PAYS_SOCIETE } from "@/lib/listes";
import { Champ, inputClass } from "./ui";

export function ChampsSociete() {
  return (
    <>
      <Champ label="Nom de la société"><input name="societe" required autoComplete="organization" className={inputClass} /></Champ>
      <Champ label="Pays" aide="Détermine la devise, la TVA et les mentions des factures. Non modifiable ensuite.">
        <select name="pays" className={inputClass}>
          {Object.entries(PAYS_SOCIETE).map(([k, p]) => <option key={k} value={k}>{p.nom} ({p.devise})</option>)}
        </select>
      </Champ>
    </>
  );
}
