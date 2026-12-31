"use client";

import { startTransition, useActionState } from "react";
import type { Etat } from "@/lib/contexte";
import { boutonPrincipal } from "./ui";

function Message({ etat }: { etat: Etat }) {
  return (
    <div aria-live="polite">
      {etat?.erreur && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{etat.erreur}</p>}
      {etat?.ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{etat.ok}</p>}
    </div>
  );
}

/** Soumis via onSubmit et non `action` : React viderait sinon les champs après une erreur. */
export function Formulaire({ action, bouton, children }: { action: (e: Etat, f: FormData) => Promise<Etat>; bouton: string; children: React.ReactNode }) {
  const [etat, envoyer, enCours] = useActionState(action, undefined);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        startTransition(() => envoyer(donnees));
      }}
    >
      {children}
      <Message etat={etat} />
      <button type="submit" disabled={enCours} className={`${boutonPrincipal} w-full sm:w-auto`}>{enCours ? "Un instant…" : bouton}</button>
    </form>
  );
}

export function BoutonAction({ action, children, className, confirmation }: { action: () => Promise<Etat>; children: React.ReactNode; className: string; confirmation?: string }) {
  const [etat, envoyer, enCours] = useActionState(async () => action(), undefined);
  return (
    <div>
      <button type="button" disabled={enCours} className={className} onClick={() => { if (!confirmation || window.confirm(confirmation)) startTransition(() => envoyer()); }}>
        {children}
      </button>
      <Message etat={etat} />
    </div>
  );
}
