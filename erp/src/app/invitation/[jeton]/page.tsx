import { accepterInvitation } from "@/app/actions/compte";
import { CadreAcces } from "@/components/acces";
import { Formulaire } from "@/components/formulaire";
import { Champ, inputClass } from "@/components/ui";
import { lireInvitation } from "@/lib/comptes";

export const metadata = { title: "Invitation" };

export default async function Page({ params }: PageProps<"/invitation/[jeton]">) {
  const { jeton } = await params;
  const i = await lireInvitation(jeton);
  if (!i) return <CadreAcces titre="Invitation expirée"><p className="text-sm text-slate-600">Ce lien n&apos;est plus valable. Demandez-en un nouveau à l&apos;administrateur de la société.</p></CadreAcces>;
  return (
    <CadreAcces titre={`Rejoindre ${i.societe}`}>
      <p className="mb-4 text-sm text-slate-600">
        {i.compteExiste ? <>Connectez-vous avec votre compte <strong>{i.email}</strong>.</> : <>Votre compte sera créé avec l&apos;adresse <strong>{i.email}</strong>.</>} Rôle : {i.role}.
      </p>
      <Formulaire action={accepterInvitation.bind(null, jeton)} bouton="Rejoindre la société">
        {!i.compteExiste && <Champ label="Votre nom"><input name="nom" required autoComplete="name" className={inputClass} /></Champ>}
        <Champ label="Mot de passe" aide={i.compteExiste ? undefined : "10 caractères au minimum."}>
          <input name="motDePasse" type="password" required minLength={i.compteExiste ? undefined : 10} autoComplete={i.compteExiste ? "current-password" : "new-password"} className={inputClass} />
        </Champ>
      </Formulaire>
    </CadreAcces>
  );
}
