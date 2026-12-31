import { enregistrerCommerce } from "@/app/actions";
import { Formulaire } from "@/components/formulaire";
import { ChampPosition } from "@/components/position";
import { Champ, EnTete, inputClass } from "@/components/ui";
import { exigerUtilisateur } from "@/lib/contexte";
import { infosPays, PAYS, TYPES_COMMERCE } from "@/lib/listes";

export const metadata = { title: "Fiche du commerce" };

export default async function Profil() {
  const u = await exigerUtilisateur("/commerce/profil");
  const c = u.commerce;
  return (
    <div className="mx-auto max-w-lg">
      <EnTete titre={c ? "Fiche du commerce" : "Inscrire mon commerce"} sousTitre={c ? "Changer le nom ou l'identifiant impose une nouvelle vérification." : "Nous vérifions chaque commerce avant sa première publication."} />
      <Formulaire action={enregistrerCommerce} bouton="Enregistrer">
        <Champ label="Nom du commerce"><input name="nom" required maxLength={120} defaultValue={c?.nom} className={inputClass} /></Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Type"><select name="type" required defaultValue={c?.type ?? ""} className={inputClass}><option value="" disabled>Choisir</option>{TYPES_COMMERCE.map((t) => <option key={t}>{t}</option>)}</select></Champ>
          <Champ label="Pays"><select name="pays" required disabled={!!c} defaultValue={c?.pays ?? ""} className={`${inputClass} disabled:bg-slate-100`}><option value="" disabled>Choisir</option>{Object.entries(PAYS).map(([k, p]) => <option key={k} value={k}>{p.nom}</option>)}</select></Champ>
        </div>
        <Champ label={c ? infosPays(c.pays).identifiant : "SIRET (France) ou ICE (Maroc)"}><input name="identifiant" inputMode="numeric" required defaultValue={c?.identifiant} className={inputClass} /></Champ>
        <Champ label="Adresse"><input name="adresse" required maxLength={200} defaultValue={c?.adresse} className={inputClass} /></Champ>
        <div className="grid grid-cols-[8rem_1fr] gap-3">
          <Champ label="Code postal"><input name="codePostal" maxLength={10} defaultValue={c?.codePostal ?? ""} className={inputClass} /></Champ>
          <Champ label="Ville"><input name="ville" required maxLength={80} defaultValue={c?.ville} className={inputClass} /></Champ>
        </div>
        <Champ label="Téléphone du commerce" aide="Visible par les clients."><input name="telephone" type="tel" required defaultValue={c?.telephone ?? u.telephone} className={inputClass} /></Champ>
        <ChampPosition latitude={c?.latitude} longitude={c?.longitude} />
      </Formulaire>
    </div>
  );
}
