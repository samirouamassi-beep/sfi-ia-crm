import { boutonPrincipal, Carte, Champ, EnTete, inputClass } from "@/components/ui";
import { exiger } from "@/lib/contexte";
import { iso } from "@/lib/dates";

export const metadata = { title: "Export comptable" };

export default async function Page() {
  const { aujourdhui: a } = await exiger("export");
  const debut = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() - 1, 1));
  const fin = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), 0));
  const carte = (titre: string, texte: string, action: string) => (
    <Carte titre={titre}>
      <p className="mb-4 text-sm text-slate-600">{texte}</p>
      <form action={action} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Du"><input type="date" name="du" required defaultValue={iso(debut)} className={inputClass} /></Champ>
          <Champ label="Au"><input type="date" name="au" required defaultValue={iso(fin)} className={inputClass} /></Champ>
        </div>
        <button className={boutonPrincipal}>Télécharger (CSV)</button>
      </form>
    </Carte>
  );
  return (
    <>
      <EnTete titre="Export comptable" sousTitre="Fichiers à transmettre à votre comptable, lisibles dans Excel" />
      <div className="grid gap-4 lg:grid-cols-2">
        {carte("Journal des ventes", "Factures et avoirs validés sur la période, une ligne par taux de TVA. Les avoirs sont en négatif.", "/export/ventes")}
        {carte("Encaissements", "Règlements et remboursements enregistrés sur la période, avec la facture concernée.", "/export/reglements")}
      </div>
    </>
  );
}
