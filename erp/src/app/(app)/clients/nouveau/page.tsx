import { ClientForm } from "@/components/client-form";
import { EnTete } from "@/components/ui";
import { exiger } from "@/lib/contexte";

export const metadata = { title: "Nouveau client" };

export default async function Page() {
  const ctx = await exiger("tiers");
  return (<><EnTete titre="Nouveau client" /><ClientForm valeurs={{ pays: ctx.societe.pays }} delaiDefaut={ctx.societe.delaiPaiement} /></>);
}
