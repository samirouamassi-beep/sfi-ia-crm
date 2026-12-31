import { montant, reduction } from "@/lib/format";

/** Étiquette de prix, élément visuel récurrent de l'application. */
export function Prix({ initial, prix, pays }: { initial: number; prix: number; pays: string }) {
  return (
    <span className="inline-flex items-baseline gap-2 whitespace-nowrap">
      <strong className="rounded-md bg-abricot px-2 py-0.5 text-lg font-bold text-prune-fonce">{montant(prix, pays)}</strong>
      <s className="text-sm text-slate-600"><span className="sr-only">au lieu de </span>{montant(initial, pays)}</s>
      <span className="text-sm font-semibold text-prune">−{reduction(initial, prix)} %</span>
    </span>
  );
}
