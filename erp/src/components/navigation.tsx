"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Menu({ groupes }: { groupes: { titre?: string; liens: { href: string; label: string }[] }[] }) {
  const chemin = usePathname();
  return (
    <nav aria-label="Menu principal" className="flex gap-1 overflow-x-auto lg:flex-col lg:gap-4 lg:overflow-visible">
      {groupes.map((g, i) => (
        <div key={i} className="flex gap-1 lg:flex-col lg:gap-0.5">
          {g.titre && <div className="hidden px-3 pb-1 text-xs text-slate-500 lg:block">{g.titre}</div>}
          {g.liens.map((l) => {
            const actif = l.href === "/" || l.href === "/parametres" ? chemin === l.href : chemin.startsWith(l.href);
            return (
              <Link key={l.href} href={l.href} aria-current={actif ? "page" : undefined}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm ${actif ? "bg-teal-50 font-medium text-teal-900" : "text-slate-700 hover:bg-slate-100"}`}>
                {l.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
export function ChoixSociete({ societes, active, action }: { societes: { id: string; nom: string }[]; active: string; action: (f: FormData) => void }) {
  return (
    <form action={action}>
      <select key={active} name="societeId" defaultValue={active} aria-label="Société active" onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm font-medium">
        {societes.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
      </select>
    </form>
  );
}
