import Link from "next/link";
import { sInscrire } from "@/app/actions/compte";
import { CadreAcces } from "@/components/acces";
import { Formulaire } from "@/components/formulaire";
import { ChampsSociete } from "@/components/champs-societe";
import { Champ, inputClass, lienClass } from "@/components/ui";
import { inscriptionOuverte } from "@/lib/inscription";

export const metadata = { title: "Créer une société" };
export const dynamic = "force-dynamic"; // INSCRIPTION_OUVERTE est lue à chaque requête

export default function Page() {
  const connexion = <Link href="/connexion" className={lienClass}>J&apos;ai déjà un compte</Link>;
  if (!inscriptionOuverte())
    return <CadreAcces titre="Inscriptions fermées" pied={connexion}><p className="text-sm text-slate-600">Demandez une invitation à l&apos;administrateur de votre société.</p></CadreAcces>;
  return (
    <CadreAcces titre="Créer une société" pied={connexion}>
      <Formulaire action={sInscrire} bouton="Créer la société">
        <ChampsSociete />
        <Champ label="Votre nom"><input name="nom" required autoComplete="name" className={inputClass} /></Champ>
        <Champ label="Email"><input name="email" type="email" required autoComplete="username" className={inputClass} /></Champ>
        <Champ label="Mot de passe" aide="10 caractères au minimum."><input name="motDePasse" type="password" required minLength={10} autoComplete="new-password" className={inputClass} /></Champ>
      </Formulaire>
    </CadreAcces>
  );
}
