export function EnTete({ titre, sousTitre, action }: { titre: string; sousTitre?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold text-prune">{titre}</h1>
        {sousTitre && <div className="mt-1 text-slate-600">{sousTitre}</div>}
      </div>
      {action}
    </div>
  );
}
export function Champ({ label, aide, children }: { label: string; aide?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-slate-800">
      {label}
      {children}
      {aide && <span className="mt-1 block text-sm font-normal text-slate-600">{aide}</span>}
    </label>
  );
}
const TONS: Record<string, string> = {
  "À récupérer": "bg-abricot text-prune-fonce", "En attente": "bg-abricot text-prune-fonce",
  Récupéré: "bg-emerald-100 text-emerald-900", Validé: "bg-emerald-100 text-emerald-900",
  "Non récupéré": "bg-red-100 text-red-900", Suspendu: "bg-red-100 text-red-900",
};
export function Badge({ children }: { children: string }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONS[children] ?? "bg-slate-100 text-slate-700"}`}>{children}</span>;
}
export const carteClass = "rounded-2xl border border-slate-200 bg-white p-4";
export const lienClass = "font-medium text-prune underline underline-offset-2";
export const inputClass =
  "mt-1 block h-11 w-full rounded-lg border border-slate-400 bg-white px-3 text-base font-normal text-slate-900 focus:border-prune focus:outline-none focus:ring-2 focus:ring-prune/40";
const bouton =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-prune disabled:opacity-50";
export const boutonPrincipal = `${bouton} bg-prune text-white hover:bg-prune-fonce`;
export const boutonSecondaire = `${bouton} border border-slate-400 bg-white text-slate-800 hover:bg-brume`;
