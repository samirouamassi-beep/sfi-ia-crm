import Link from "next/link";
import { creerSociete } from "@/app/actions/compte";
import { ChampsSociete } from "@/components/champs-societe";
import { Formulaire } from "@/components/formulaire";
import { boutonSecondaire, Carte, EnTete } from "@/components/ui";
import { exiger } from "@/lib/contexte";

export const metadata = { title: "Nouvelle société" };

export default async function Page() {
  await exiger("parametres");
  return (
    <>
      <EnTete titre="Nouvelle société" sousTitre="Ses données sont séparées de vos autres sociétés. Vous en serez l'administrateur." />
      <Carte className="max-w-md"><Formulaire action={creerSociete} bouton="Créer la société" annexe={<Link href="/parametres" className={boutonSecondaire}>Annuler</Link>}><ChampsSociete /></Formulaire></Carte>
    </>
  );
}
