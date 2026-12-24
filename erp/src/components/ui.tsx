import Link from "next/link";

export function Carte({ titre, action, children, className = "" }: { titre?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}>
      {(titre || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {titre && <h2 className="text-sm font-semibold text-slate-900">{titre}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function EnTete({ titre, sousTitre, actions }: { titre: React.ReactNode; sousTitre?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-slate-900">{titre}</h1>
        {sousTitre && <div className="mt-0.5 text-sm text-slate-600">{sousTitre}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-start gap-2">{actions}</div>}
    </div>
  );
}
export function Kpi({ label, valeur, detail, href }: { label: string; valeur: string; detail?: string; href?: string }) {
  const contenu = (
    <>
      <div className="text-sm text-slate-600">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{valeur}</div>
      {detail && <div className="mt-0.5 text-xs text-slate-500">{detail}</div>}
    </>
  );
  const c = "block rounded-xl border border-slate-200 bg-white p-4 shadow-sm";
  return href ? <Link href={href} className={`${c} hover:border-teal-600`}>{contenu}</Link> : <div className={c}>{contenu}</div>;
}
const TONS: Record<string, string> = {
  Brouillon: "bg-slate-100 text-slate-700",
  Envoyé: "bg-sky-100 text-sky-800",
  "À payer": "bg-sky-100 text-sky-800",
  Partielle: "bg-amber-100 text-amber-900",
  "À rembourser": "bg-amber-100 text-amber-900",
  "En retard": "bg-red-100 text-red-800",
  Refusé: "bg-red-50 text-red-800",
  Annulée: "bg-slate-200 text-slate-700",
  Expiré: "bg-amber-100 text-amber-900",
};
export function Badge({ children }: { children: string }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONS[children] ?? "bg-emerald-100 text-emerald-800"}`}>{children}</span>;
}
export function Vide({ children }: { children: React.ReactNode }) {
  return <div className="py-8 text-center text-sm text-slate-500">{children}</div>;
}
export function Pagination({ page, total, taille, lien }: { page: number; total: number; taille: number; lien: (p: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / taille));
  if (pages === 1) return null;
  return (
    <div className="mt-3 flex items-center justify-end gap-3 text-sm text-slate-600">
      {page > 1 && <Link className={lienClass} href={lien(page - 1)}>Précédent</Link>}
      <span>Page {page} sur {pages}</span>
      {page < pages && <Link className={lienClass} href={lien(page + 1)}>Suivant</Link>}
    </div>
  );
}
export function Champ({ label, children, aide, className = "" }: { label: string; children: React.ReactNode; aide?: string; className?: string }) {
  return (
    <label className={`block text-sm font-medium text-slate-700 ${className}`}>
      {label}
      {children}
      {aide && <span className="mt-1 block text-xs font-normal text-slate-500">{aide}</span>}
    </label>
  );
}
export const lienClass = "font-medium text-teal-800 hover:underline";
export const inputClass =
  "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700";
const bouton = "inline-flex items-center justify-center rounded-md px-3.5 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50";
export const boutonPrincipal = `${bouton} bg-teal-700 text-white hover:bg-teal-800`;
export const boutonSecondaire = `${bouton} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
export const boutonDanger = `${bouton} border border-red-200 bg-white text-red-700 hover:bg-red-50`;
export const thClass = "px-3 py-2 text-left text-xs font-medium text-slate-500";
export const tdClass = "px-3 py-2.5 align-middle";
export const droite = "text-right tabular-nums whitespace-nowrap";
