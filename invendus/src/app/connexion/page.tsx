import Link from "next/link";
import { seConnecter } from "@/app/actions";
import { Formulaire } from "@/components/formulaire";
import { Champ, EnTete, inputClass, lienClass } from "@/components/ui";
import { cheminInterne } from "@/lib/contexte";

export const metadata = { title: "Connexion" };

export default async function Connexion({ searchParams }: PageProps<"/connexion">) {
  const suite = cheminInterne((await searchParams).suite);
  return (
    <div className="mx-auto max-w-sm">
      <EnTete titre="Connexion" />
      <Formulaire action={seConnecter.bind(null, suite)} bouton="Se connecter">
        <Champ label="Email"><input name="email" type="email" autoComplete="email" required className={inputClass} /></Champ>
        <Champ label="Mot de passe"><input name="motDePasse" type="password" autoComplete="current-password" required className={inputClass} /></Champ>
      </Formulaire>
      <p className="mt-6">Pas encore de compte ? <Link className={lienClass} href={`/inscription?suite=${encodeURIComponent(suite)}`}>Créer un compte</Link></p>
    </div>
  );
}
