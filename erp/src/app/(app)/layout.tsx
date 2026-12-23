import { changerSociete, seDeconnecter } from "@/app/actions/compte";
import { ChoixSociete, Menu } from "@/components/navigation";
import { contexte } from "@/lib/contexte";
import { MARQUE } from "@/lib/marque";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await contexte();
  const groupes = [
    { liens: [{ href: "/", label: "Tableau de bord" }] },
    {
      titre: "Ventes",
      liens: [
        { href: "/ventes/devis", label: "Devis" },
        { href: "/ventes/commandes", label: "Commandes" },
        { href: "/ventes/factures", label: "Factures" },
        { href: "/ventes/avoirs", label: "Avoirs" },
        { href: "/relances", label: "Relances" },
      ],
    },
    { titre: "Fichiers", liens: [{ href: "/clients", label: "Clients" }, { href: "/articles", label: "Articles" }] },
    ...(ctx.peut("parametres")
      ? [{ titre: "Réglages", liens: [{ href: "/parametres", label: "Société" }, { href: "/parametres/equipe", label: "Équipe" }] }]
      : []),
  ];
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="border-b border-slate-200 bg-white lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <div className="flex h-full flex-col gap-3 p-3 lg:gap-5 lg:p-4">
          <div className="flex items-center gap-3 lg:block lg:space-y-3">
            <p className="whitespace-nowrap px-1 text-sm font-semibold text-teal-800">{MARQUE.nom}</p>
            <div className="min-w-0 flex-1"><ChoixSociete societes={ctx.societes} active={ctx.societeId} action={changerSociete} /></div>
            <form action={seDeconnecter} className="lg:hidden"><button className="text-sm text-slate-600">Déconnexion</button></form>
          </div>
          <Menu groupes={groupes} />
          <div className="mt-auto hidden px-3 text-sm lg:block">
            <p className="truncate font-medium">{ctx.utilisateur.nom}</p>
            <p className="text-xs text-slate-500">{ctx.role}</p>
            <form action={seDeconnecter}><button className="mt-2 text-slate-600 hover:text-slate-900">Déconnexion</button></form>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 lg:px-8"><div className="mx-auto max-w-6xl">{children}</div></main>
    </div>
  );
}
