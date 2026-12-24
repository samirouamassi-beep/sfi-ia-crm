import Link from "next/link";
import { redirect } from "next/navigation";
import { seConnecter } from "@/app/actions/compte";
import { CadreAcces } from "@/components/acces";
import { Formulaire } from "@/components/formulaire";
import { Champ, inputClass, lienClass } from "@/components/ui";
import { sessionCourante } from "@/lib/contexte";
import { inscriptionOuverte } from "@/lib/inscription";

export const metadata = { title: "Connexion" };

export default async function Page() {
  if (await sessionCourante()) redirect("/");
  return (
    <CadreAcces titre="Connexion" pied={inscriptionOuverte() && <Link href="/inscription" className={lienClass}>Créer une société</Link>}>
      <Formulaire action={seConnecter} bouton="Se connecter">
        <Champ label="Email"><input name="email" type="email" required autoFocus autoComplete="username" className={inputClass} /></Champ>
        <Champ label="Mot de passe"><input name="motDePasse" type="password" required autoComplete="current-password" className={inputClass} /></Champ>
      </Formulaire>
    </CadreAcces>
  );
}
