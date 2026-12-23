// Contrôle de forme des identifiants légaux (sans interroger d'annuaire officiel).

export const nettoyer = (v: string) => v.replace(/[\s.]/g, "").toUpperCase();

function luhn(chiffres: string): boolean {
  let somme = 0;
  [...chiffres].reverse().forEach((c, i) => {
    let n = Number(c);
    if (i % 2 === 1) n = n * 2 > 9 ? n * 2 - 9 : n * 2;
    somme += n;
  });
  return somme % 10 === 0;
}
export const iceValide = (v: string) => /^\d{15}$/.test(v);
export const sirenValide = (v: string) => /^\d{9}$/.test(v) && luhn(v);
export function siretValide(v: string): boolean {
  if (!/^\d{14}$/.test(v)) return false;
  // Établissements de La Poste : règle particulière (somme des chiffres multiple de 5).
  if (v.startsWith("356000000")) return luhn(v) || [...v].reduce((s, c) => s + Number(c), 0) % 5 === 0;
  return luhn(v);
}
export function tvaIntraValide(v: string): boolean {
  if (v.startsWith("FR")) return /^FR[0-9A-Z]{2}\d{9}$/.test(v) && sirenValide(v.slice(4));
  return /^[A-Z]{2}[0-9A-Z+*]{2,12}$/.test(v);
}
