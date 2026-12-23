import { ArticleForm } from "@/components/article-form";
import { EnTete } from "@/components/ui";
import { exiger } from "@/lib/contexte";
import { tauxAutorises } from "@/lib/listes";

export const metadata = { title: "Nouvel article" };

export default async function Page() {
  const { societe } = await exiger("tiers");
  return (<><EnTete titre="Nouvel article" /><ArticleForm taux={tauxAutorises(societe)} devise={societe.devise} /></>);
}
