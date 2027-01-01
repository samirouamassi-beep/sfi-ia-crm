// Contrôle de forme uniquement : l'existence du commerce est vérifiée par l'administrateur.
export const nettoyer = (v: string) => v.replace(/[\s.]/g, "");

function luhn(chiffres: string): boolean {
  let somme = 0;
  [...chiffres].reverse().forEach((c, i) => {
    let n = Number(c);
    if (i % 2 === 1) n = n * 2 > 9 ? n * 2 - 9 : n * 2;
    somme += n;
  });
  return somme % 10 === 0;
}
export const identifiantValide = (v: string, pays: string) => (pays === "MA" ? /^\d{15}$/.test(v) : /^\d{14}$/.test(v) && luhn(v));
