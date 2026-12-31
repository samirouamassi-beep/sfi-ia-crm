import Link from "next/link";
import { sInscrire } from "@/app/actions";
import { Formulaire } from "@/components/formulaire";
import { Champ, EnTete, inputClass, lienClass } from "@/components/ui";
import { cheminInterne } from "@/lib/contexte";

export const metadata = { title: "Créer un compte" };

export default async function Inscription({ searchParams }: PageProps<"/inscription">) {
  const suite = cheminInterne((await searchParams).suite);
  const pro = suite.startsWith("/commerce");
  return (
    <div className="mx-auto max-w-sm">
      <EnTete titre="Créer un compte" sousTitre={pro ? "Étape suivante : la fiche de votre commerce." : undefined} />
      <Formulaire action={sInscrire.bind(null, suite)} bouton="Créer mon compte">
        <Champ label="Nom complet"><input name="nom" autoComplete="name" required maxLength={100} className={inputClass} /></Champ>
        <Champ label="Email"><input name="email" type="email" autoComplete="email" required className={inputClass} /></Champ>
        <Champ label="Téléphone" aide="Transmis au commerce uniquement quand vous réservez."><input name="telephone" type="tel" autoComplete="tel" required className={inputClass} /></Champ>
        <Champ label="Mot de passe" aide="10 caractères minimum."><input name="motDePasse" type="password" autoComplete="new-password" required minLength={10} className={inputClass} /></Champ>
      </Formulaire>
      <p className="mt-6">Déjà inscrit ? <Link className={lienClass} href={`/connexion?suite=${encodeURIComponent(suite)}`}>Se connecter</Link></p>
    </div>
  );
}
