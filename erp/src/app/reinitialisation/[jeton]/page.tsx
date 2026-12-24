import Link from "next/link";
import { reinitialiser } from "@/app/actions/compte";
import { CadreAcces } from "@/components/acces";
import { Formulaire } from "@/components/formulaire";
import { Champ, inputClass, lienClass } from "@/components/ui";
import { reinitialisationValide } from "@/lib/comptes";

export const metadata = { title: "Nouveau mot de passe" };

export default async function Page({ params }: PageProps<"/reinitialisation/[jeton]">) {
  const { jeton } = await params;
  if (!(await reinitialisationValide(jeton)))
    return <CadreAcces titre="Lien expiré" pied={<Link href="/mot-de-passe-oublie" className={lienClass}>Faire une nouvelle demande</Link>}><p className="text-sm text-slate-600">Ce lien a déjà servi ou date de plus d&apos;une heure.</p></CadreAcces>;
  return (
    <CadreAcces titre="Nouveau mot de passe">
      <Formulaire action={reinitialiser.bind(null, jeton)} bouton="Changer le mot de passe">
        <Champ label="Nouveau mot de passe" aide="10 caractères au minimum. Vous serez déconnecté de tous vos appareils."><input name="motDePasse" type="password" required minLength={10} autoFocus autoComplete="new-password" className={inputClass} /></Champ>
      </Formulaire>
    </CadreAcces>
  );
}
