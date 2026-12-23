import { notFound } from "next/navigation";
import { ClientForm } from "@/components/client-form";
import { EnTete } from "@/components/ui";
import { exiger } from "@/lib/contexte";

export const metadata = { title: "Modifier le client" };

export default async function Page({ params }: PageProps<"/clients/[id]/modifier">) {
  const ctx = await exiger("tiers");
  const { id } = await params;
  const c = await ctx.base.client.findFirst({ where: { id }, omit: { societeId: true, createdAt: true, updatedAt: true } });
  if (!c) notFound();
  return (<><EnTete titre={`Modifier ${c.nom}`} /><ClientForm id={id} valeurs={c} delaiDefaut={ctx.societe.delaiPaiement} /></>);
}
