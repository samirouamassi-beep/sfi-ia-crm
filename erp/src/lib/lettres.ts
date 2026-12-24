// Montant en toutes lettres (usage marocain : « Arrêtée la présente facture à la somme de… »).

const UNITES = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const DIZAINES = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];

function moinsDeCent(n: number, final: boolean): string {
  if (n < 20) return UNITES[n];
  const d = Math.floor(n / 10);
  const reste = d === 7 || d === 9 ? n - (d - 1) * 10 : n % 10;
  if (reste === 0) return d === 8 && final ? "quatre-vingts" : DIZAINES[d];
  const liaison = (reste === 1 || reste === 11) && d < 8 ? " et " : "-";
  return DIZAINES[d] + liaison + UNITES[reste];
}
/** `final` : rien ne suit (ou un nom comme « million ») ; accorde « cents » et « quatre-vingts ». */
function moinsDeMille(n: number, final: boolean): string {
  const c = Math.floor(n / 100);
  const r = n % 100;
  if (c === 0) return moinsDeCent(r, final);
  const cent = c === 1 ? "cent" : `${UNITES[c]} cent${r === 0 && final ? "s" : ""}`;
  return r === 0 ? cent : `${cent} ${moinsDeCent(r, final)}`;
}
export function nombreEnLettres(n: number): string {
  if (n === 0) return "zéro";
  const morceaux: string[] = [];
  const milliards = Math.floor(n / 1e9);
  const millions = Math.floor(n / 1e6) % 1000;
  const milliers = Math.floor(n / 1000) % 1000;
  const reste = n % 1000;
  if (milliards) morceaux.push(`${nombreEnLettres(milliards)} milliard${milliards > 1 ? "s" : ""}`);
  if (millions) morceaux.push(`${moinsDeMille(millions, true)} million${millions > 1 ? "s" : ""}`);
  if (milliers) morceaux.push(milliers === 1 ? "mille" : `${moinsDeMille(milliers, false)} mille`);
  if (reste) morceaux.push(moinsDeMille(reste, true));
  return morceaux.join(" ");
}
export function montantEnLettres(centimes: number, devise: string): string {
  const entier = Math.floor(centimes / 100);
  const c = centimes % 100;
  const nom = devise === "EUR" ? "euro" : "dirham";
  // « un million de dirhams », mais « un million cent dirhams ».
  const de = entier >= 1e6 && entier % 1e6 === 0 ? (nom === "euro" ? "d'" : "de ") : "";
  const texte = `${nombreEnLettres(entier)} ${de}${nom}${entier > 1 ? "s" : ""}`;
  return c ? `${texte} et ${nombreEnLettres(c)} centime${c > 1 ? "s" : ""}` : texte;
}
