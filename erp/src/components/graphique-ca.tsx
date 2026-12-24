"use client";

import { useState } from "react";
import { formatMontant } from "@/lib/format";
import { Vide } from "./ui";

/** Barres mensuelles, une seule série. Info-bulle au survol et au clavier ; tableau dépliable. */
export function GraphiqueCa({ donnees, devise }: { donnees: { court: string; long: string; ht: number }[]; devise: string }) {
  const [actif, setActif] = useState<number | null>(null);
  const vide = donnees.every((d) => d.ht === 0);
  const max = Math.max(...donnees.map((d) => d.ht), 1);
  const ordre = 10 ** Math.floor(Math.log10(max));
  const haut = [1, 2, 2.5, 5, 10].map((k) => k * ordre).find((x) => x >= max)!;
  const m = (c: number) => formatMontant(c, devise, 0);
  const compact = (c: number) => new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 }).format(c / 100);
  if (vide) return <Vide>Le graphique apparaîtra dès la première facture validée.</Vide>;
  return (
    <div>
      <div className="relative flex h-52 pl-12">
        {[0, 0.5, 1].map((g) => (
          <div key={g} className="absolute left-0 right-0 flex translate-y-1/2 items-center" style={{ bottom: `calc(1.5rem + (100% - 2.5rem) * ${g})` }}>
            <span className="w-10 -translate-y-px pr-2 text-right text-xs leading-none text-slate-500">{compact(haut * g)}</span>
            <span className={`h-px flex-1 ${g === 0 ? "bg-slate-300" : "bg-slate-100"}`} />
          </div>
        ))}
        {donnees.map((d, i) => (
          <button key={i} type="button" aria-label={`${d.long} : ${m(d.ht)}`} onMouseEnter={() => setActif(i)} onMouseLeave={() => setActif(null)} onFocus={() => setActif(i)} onBlur={() => setActif(null)}
            className="relative z-10 flex h-full flex-1 cursor-default flex-col justify-end pt-4 outline-none">
            <span className="flex min-h-0 flex-1 items-end justify-center">
              <span className={`block w-full max-w-6 rounded-t ${actif === i ? "bg-teal-900" : "bg-teal-700"}`} style={{ height: `${(Math.max(0, d.ht) / haut) * 100}%` }} />
            </span>
            <span className="flex h-6 items-end justify-center text-xs text-slate-500"><span className="sm:hidden">{d.court[0].toUpperCase()}</span><span className="hidden sm:inline">{d.court}</span></span>
            {actif === i && (
              <span className={`pointer-events-none absolute top-0 z-20 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs shadow-md ${i > 8 ? "right-0" : "left-0"}`}>
                <span className="block font-semibold text-slate-900">{m(d.ht)}</span><span className="text-slate-600">{d.long}</span>
              </span>
            )}
          </button>
        ))}
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-xs text-slate-600">Voir les chiffres</summary>
        <table className="mt-2 w-full max-w-sm"><tbody>{donnees.map((d) => <tr key={d.long}><td className="py-0.5">{d.long}</td><td className="text-right tabular-nums">{m(d.ht)}</td></tr>)}</tbody></table>
      </details>
    </div>
  );
}
