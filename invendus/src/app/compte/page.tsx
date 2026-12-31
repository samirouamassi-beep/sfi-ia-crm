import { supprimerCompte } from "@/app/actions";
import { Formulaire } from "@/components/formulaire";
import { Champ, EnTete, inputClass } from "@/components/ui";
import { exigerUtilisateur } from "@/lib/contexte";

export const metadata = { title: "Mon compte" };

export default async function Compte() {
  const u = await exigerUtilisateur("/compte");
  return (
    <div className="mx-auto max-w-sm">
      <EnTete titre="Mon compte" sousTitre={<>{u.nom}<br />{u.email}</>} />
      <h2 className="text-lg font-bold">Supprimer mon compte</h2>
      <p className="my-2 text-slate-700">Vos données personnelles sont effacées et votre commerce n&apos;est plus visible. C&apos;est définitif.</p>
      <Formulaire action={supprimerCompte} bouton="Supprimer définitivement">
        <Champ label="Mot de passe"><input name="motDePasse" type="password" autoComplete="current-password" required className={inputClass} /></Champ>
      </Formulaire>
    </div>
  );
}
