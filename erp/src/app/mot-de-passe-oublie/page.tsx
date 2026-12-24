import Link from "next/link";
import { motDePasseOublie } from "@/app/actions/compte";
import { CadreAcces } from "@/components/acces";
import { Formulaire } from "@/components/formulaire";
import { Champ, inputClass, lienClass } from "@/components/ui";

export const metadata = { title: "Mot de passe oublié" };

export default function Page() {
  return (
    <CadreAcces titre="Mot de passe oublié" pied={<Link href="/connexion" className={lienClass}>Retour à la connexion</Link>}>
      <Formulaire action={motDePasseOublie} bouton="Recevoir un lien">
        <Champ label="Email de votre compte"><input name="email" type="email" required autoFocus autoComplete="username" className={inputClass} /></Champ>
      </Formulaire>
    </CadreAcces>
  );
}
