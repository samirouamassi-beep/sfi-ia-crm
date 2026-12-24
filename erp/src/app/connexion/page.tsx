import Link from "next/link";
import { redirect } from "next/navigation";
import { seConnecter } from "@/app/actions/compte";
import { CadreAcces } from "@/components/acces";
import { Formulaire } from "@/components/formulaire";
import { Champ, inputClass, lienClass } from "@/components/ui";
import { sessionCourante } from "@/lib/contexte";
import { inscriptionOuverte } from "@/lib/inscription";

export const metadata = { title: "Connexion" };

export default async function Page({ searchParams }: PageProps<"/connexion">) {
  const change = (await searchParams).motdepasse === "change";
  if (await sessionCourante()) redirect("/");
  return (
    <CadreAcces titre="Connexion" pied={<div className="flex flex-wrap justify-between gap-2"><Link href="/mot-de-passe-oublie" className={lienClass}>Mot de passe oublié ?</Link>{inscriptionOuverte() && <Link href="/inscription" className={lienClass}>Créer une société</Link>}</div>}>
      {change && <p className="mb-4 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Mot de passe modifié. Connectez-vous avec le nouveau.</p>}
      <Formulaire action={seConnecter} bouton="Se connecter">
        <Champ label="Email"><input name="email" type="email" required autoFocus autoComplete="username" className={inputClass} /></Champ>
        <Champ label="Mot de passe"><input name="motDePasse" type="password" required autoComplete="current-password" className={inputClass} /></Champ>
      </Formulaire>
    </CadreAcces>
  );
}
