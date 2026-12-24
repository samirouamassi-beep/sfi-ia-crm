import { notFound } from "next/navigation";
import { ArticleForm } from "@/components/article-form";
import { EnTete } from "@/components/ui";
import { exiger } from "@/lib/contexte";
import { tauxAutorises } from "@/lib/listes";

export const metadata = { title: "Modifier l'article" };

export default async function Page({ params }: PageProps<"/articles/[id]">) {
  const { societe, base } = await exiger("tiers");
  const { id } = await params;
  const a = await base.article.findFirst({ where: { id } });
  if (!a) notFound();
  return (<><EnTete titre={a.designation} sousTitre={a.reference} /><ArticleForm id={id} v={{ ...a, prixHt: a.prixHt.toFixed(2), tauxTva: Number(a.tauxTva) }} taux={tauxAutorises(societe)} devise={societe.devise} /></>);
}
