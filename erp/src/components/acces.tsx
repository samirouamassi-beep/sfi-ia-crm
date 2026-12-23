import { MARQUE } from "@/lib/marque";

/** Cadre des pages hors session : connexion, inscription, invitation. */
export function CadreAcces({ titre, children, pied }: { titre: string; children: React.ReactNode; pied?: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-7 shadow-sm">
        <p className="text-sm font-medium text-teal-800">{MARQUE.nom}</p>
        <h1 className="mb-5 mt-1 text-xl font-semibold text-slate-900">{titre}</h1>
        {children}
        {pied && <div className="mt-5 text-sm text-slate-600">{pied}</div>}
      </div>
    </main>
  );
}
