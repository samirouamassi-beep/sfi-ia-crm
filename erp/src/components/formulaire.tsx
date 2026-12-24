"use client";

import { startTransition, useActionState, useState } from "react";
import type { Etat } from "@/lib/contexte";
import { boutonPrincipal } from "./ui";

export function Message({ etat }: { etat: Etat }) {
  return (
    <div aria-live="polite">
      {etat?.erreur && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{etat.erreur}</p>}
      {etat?.ok && <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{etat.ok}</p>}
      {etat?.lien && <LienACopier lien={etat.lien} />}
    </div>
  );
}
function LienACopier({ lien }: { lien: string }) {
  const [copie, setCopie] = useState(false);
  return (
    <div className="mt-2 text-sm">
      <p className="text-slate-600">Lien d&apos;invitation, à transmettre vous-même si l&apos;email n&apos;arrive pas. Il est valable 7 jours et ne sera plus affiché.</p>
      <div className="mt-1 flex gap-2">
        <input readOnly value={lien} aria-label="Lien d'invitation" onFocus={(e) => e.target.select()} className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs" />
        <button type="button" className="whitespace-nowrap text-sm font-medium text-teal-800" onClick={async () => { await navigator.clipboard.writeText(lien); setCopie(true); }}>
          {copie ? "Copié" : "Copier"}
        </button>
      </div>
    </div>
  );
}

/**
 * Formulaire relié à une action serveur. Soumis via onSubmit et non `action` : React viderait
 * sinon les champs après chaque envoi, même quand l'action renvoie une erreur.
 */
export function Formulaire({
  action, children, bouton = "Enregistrer", boutonClass = boutonPrincipal, annexe, className = "space-y-4", viderSiOk,
}: {
  action: (etat: Etat, f: FormData) => Promise<Etat>;
  children?: React.ReactNode;
  bouton?: string;
  boutonClass?: string;
  annexe?: React.ReactNode;
  className?: string;
  viderSiOk?: boolean;
}) {
  const [etat, envoyer, enCours] = useActionState(action, undefined);
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const donnees = new FormData(form);
        startTransition(() => envoyer(donnees));
        if (viderSiOk) form.reset();
      }}
    >
      {children}
      <Message etat={etat} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={enCours} className={boutonClass}>{enCours ? "Un instant…" : bouton}</button>
        {annexe}
      </div>
    </form>
  );
}

/** Bouton d'action unique, avec confirmation facultative. */
export function BoutonAction({ action, children, className, confirmation }: { action: () => Promise<Etat>; children: React.ReactNode; className?: string; confirmation?: string }) {
  const [etat, envoyer, enCours] = useActionState(async () => action(), undefined);
  return (
    <div className="max-w-sm">
      <button
        type="button"
        disabled={enCours}
        className={className}
        onClick={() => {
          if (!confirmation || window.confirm(confirmation)) startTransition(() => envoyer());
        }}
      >
        {children}
      </button>
      {etat && <div className="mt-2"><Message etat={etat} /></div>}
    </div>
  );
}
