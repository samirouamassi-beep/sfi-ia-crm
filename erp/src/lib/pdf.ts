// PDF A4 des devis, commandes, factures et avoirs, avec les mentions propres à chaque pays.
// Polices standard (Helvetica, WinAnsi) : les caractères non latins ne sont pas pris en charge.
import PDFDocument from "pdfkit";
import { calculerTotaux, centimes } from "./calculs";
import { formatDate } from "./dates";
import { formatMontant, formatQuantite, formatTaux } from "./format";
import { montantEnLettres } from "./lettres";
import { PAYS_CLIENT, TYPES_DOCUMENT, type TypeDocument } from "./listes";
import type { Acheteur, Vendeur } from "./ventes";

type Dec = { toString(): string };
export type DocumentPdf = {
  type: string; numero: string | null; acompte: boolean; objet: string | null; referenceClient: string | null;
  dateEmission: Date | null; dateEcheance: Date | null; dateLivraison: Date | null; motifExoneration: string | null; notes: string | null;
  origine: { numero: string | null; dateEmission: Date | null; type: string } | null;
  lignes: { designation: string; nature: string; unite: string; quantite: Dec; prixHt: Dec; remise: Dec; tauxTva: Dec }[];
};

const txt = (s: string) =>
  s.replace(/[\u202F\u2009\u00A0]/g, " ").replace(/\u2212/g, "-").replace(/\r/g, "").replace(/[^\n\x20-\x7E\u00A0-\u00FF€œŒ‘’“”–—…•]/g, "?");
const M = 42, L = 595.28 - 2 * M, BAS = 841.89 - 78;
const ENCRE = "#1e293b", GRIS = "#64748b", TRAIT = "#cbd5e1", ACCENT = "#0f766e";

export function mentions(d: DocumentPdf, v: Vendeur, a: Acheteur): string[] {
  const l: string[] = [];
  const fiscal = d.type === "FACTURE" || d.type === "AVOIR";
  const exonere = d.lignes.some((x) => Number(x.tauxTva) === 0);
  if (exonere) l.push((v.regimeTva === "Franchise" ? v.mentionExoneration : d.motifExoneration) ?? "");
  if (fiscal && v.pays === "FR") {
    const natures = new Set(d.lignes.map((x) => x.nature));
    l.push(`Nature de l'opération : ${natures.size > 1 ? "livraison de biens et prestation de services" : natures.has("Bien") ? "livraison de biens" : "prestation de services"}.`);
    if (v.tvaSurDebits) l.push("Option pour le paiement de la taxe d'après les débits.");
  }
  if (d.type === "FACTURE" && v.pays === "FR") {
    l.push("Pas d'escompte pour paiement anticipé.");
    if (a.type !== "Particulier")
      l.push(`En cas de retard de paiement : pénalités au taux annuel de ${v.tauxPenalites ? formatTaux(Number(v.tauxPenalites)) : "refinancement de la BCE majoré de 10 points"}, et indemnité forfaitaire pour frais de recouvrement de 40 €.`);
  }
  if (d.type === "FACTURE" && v.pays === "MA" && a.type !== "Particulier")
    l.push(`Tout retard de paiement donne lieu à une pénalité${v.tauxPenalites ? ` de ${formatTaux(Number(v.tauxPenalites))} l'an` : ""}, conformément au Code de commerce (loi n° 69-21).`);
  return l.filter(Boolean);
}
function identifiantsVendeur(v: Vendeur): string {
  const champs: [string, string | null][] = v.pays === "MA"
    ? [["ICE", v.ice], ["IF", v.identifiantFiscal], ["RC", v.registreCommerce], ["TP", v.taxeProfessionnelle], ["CNSS", v.cnss]]
    : [["SIRET", v.siret], ["RCS", v.registreCommerce], ["TVA", v.tvaIntra]];
  return champs.filter(([, x]) => x).map(([k, x]) => `${k} ${x}`).join("  •  ");
}

export function genererPdf(d: DocumentPdf, v: Vendeur, a: Acheteur): Promise<Buffer> {
  const type = d.type as TypeDocument;
  const m = (c: number) => txt(formatMontant(c, v.devise));
  const titre = d.acompte ? "Facture d'acompte" : type === "COMMANDE" ? "Bon de commande" : TYPES_DOCUMENT[type].nom;
  const doc = new PDFDocument({ size: "A4", margins: { top: M, left: M, right: M, bottom: 0 }, bufferPages: true, info: { Title: `${titre} ${d.numero ?? "brouillon"}`, Author: v.nom } });
  const blocs: Buffer[] = [];
  doc.on("data", (b: Buffer) => blocs.push(b));
  const fini = new Promise<Buffer>((ok, ko) => { doc.on("end", () => ok(Buffer.concat(blocs))); doc.on("error", ko); });
  const police = (gras: boolean, taille: number, couleur = ENCRE) => doc.font(gras ? "Helvetica-Bold" : "Helvetica").fontSize(taille).fillColor(couleur);
  const place = (h: number) => { if (doc.y + h > BAS) { doc.addPage(); return true; } return false; };

  // Vendeur
  police(true, 14).text(txt([v.nom, v.formeJuridique].filter(Boolean).join(" ")), M, M, { width: 270 });
  police(false, 8.5, GRIS).text(txt([v.adresse, [v.codePostal, v.ville].filter(Boolean).join(" "), v.telephone, v.email, v.siteWeb].filter(Boolean).join("\n")), { width: 270 });
  const finVendeur = doc.y;
  // Titre et dates
  police(true, 17, ACCENT).text(txt(titre), M + 280, M, { width: L - 280, align: "right" });
  police(true, 11).text(d.numero ?? "BROUILLON, sans valeur", { width: L - 280, align: "right" });
  const dates: [string, string][] = [];
  if (d.dateEmission) dates.push(["Date", formatDate(d.dateEmission)]);
  if (d.dateEcheance) dates.push([type === "DEVIS" ? "Valable jusqu'au" : "Échéance", formatDate(d.dateEcheance)]);
  if (d.dateLivraison) dates.push(["Livraison / prestation", formatDate(d.dateLivraison)]);
  if (d.referenceClient) dates.push(["Votre référence", d.referenceClient]);
  if (d.origine?.numero) dates.push([type === "AVOIR" ? "Facture d'origine" : TYPES_DOCUMENT[d.origine.type as TypeDocument].nom, `${d.origine.numero} du ${formatDate(d.origine.dateEmission)}`]);
  doc.moveDown(0.4);
  for (const [k, x] of dates) police(false, 8.5, GRIS).text(txt(`${k} : ${x}`), { width: L - 280, align: "right" });
  // Client
  const yClient = Math.max(finVendeur, doc.y) + 18;
  const idClient = [a.ice && `ICE ${a.ice}`, a.identifiantFiscal && `IF ${a.identifiantFiscal}`, a.siren && `SIREN ${a.siren}`, a.tvaIntra && `TVA ${a.tvaIntra}`].filter(Boolean).join("  •  ");
  police(false, 8, GRIS).text("Client", M + 260, yClient, { width: L - 260 });
  police(true, 10.5).text(txt(a.nom), { width: L - 260 });
  police(false, 9).text(txt([a.contact, a.adresse, [a.codePostal, a.ville].filter(Boolean).join(" "), a.pays !== v.pays ? PAYS_CLIENT[a.pays] : null, idClient].filter(Boolean).join("\n")), { width: L - 260 });
  doc.y += 18;
  if (d.objet) { police(true, 9.5).text(txt(`Objet : ${d.objet}`), M, doc.y, { width: L }); doc.y += 8; }

  // Lignes
  const remises = d.lignes.some((l) => Number(l.remise) > 0);
  const cols = [
    { t: "Désignation", w: 0, g: true }, { t: "Quantité", w: 72 }, { t: "Prix unit. HT", w: 82 }, ...(remises ? [{ t: "Remise", w: 46 }] : []), { t: "TVA", w: 40 }, { t: "Total HT", w: 88 },
  ] as { t: string; w: number; g?: boolean }[];
  cols[0].w = L - cols.reduce((s, c) => s + c.w, 0);
  const rangee = (cellules: string[], y: number) => {
    let x = M;
    cellules.forEach((c, i) => { doc.text(c, x + 5, y, { width: cols[i].w - 10, align: cols[i].g ? "left" : "right" }); x += cols[i].w; });
  };
  const entete = () => {
    const y = doc.y;
    doc.rect(M, y, L, 19).fill(ACCENT);
    police(true, 8.5, "#ffffff");
    rangee(cols.map((c) => txt(c.t)), y + 6);
    doc.y = y + 19;
  };
  const totaux = calculerTotaux(d.lignes);
  entete();
  d.lignes.forEach((l, i) => {
    police(false, 9);
    const cellules = [
      l.designation, `${formatQuantite(Number(l.quantite))} ${l.unite}`, formatMontant(centimes(l.prixHt), v.devise),
      ...(remises ? [Number(l.remise) ? formatTaux(Number(l.remise)) : ""] : []), formatTaux(Number(l.tauxTva)), formatMontant(totaux.lignes[i], v.devise),
    ].map(txt);
    const h = Math.max(...cellules.map((c, j) => doc.heightOfString(c, { width: cols[j].w - 10 }))) + 10;
    if (place(h)) entete();
    const y = doc.y;
    police(false, 9);
    rangee(cellules, y + 5);
    doc.moveTo(M, y + h).lineTo(M + L, y + h).lineWidth(0.5).strokeColor(TRAIT).stroke();
    doc.y = y + h;
  });

  // Totaux
  place(60 + totaux.ventilation.length * 15);
  doc.y += 10;
  const total = (k: string, x: string, gras = false) => {
    const y = doc.y;
    police(gras, gras ? 11 : 9).text(txt(k), M + 250, y, { width: L - 370 });
    doc.text(x, M + L - 125, y, { width: 120, align: "right" });
    doc.y = y + (gras ? 19 : 15);
  };
  total("Total HT", m(totaux.ht));
  for (const x of totaux.ventilation) total(`TVA ${formatTaux(x.taux)} sur ${formatMontant(x.base, v.devise)}`, m(x.tva));
  total(type === "AVOIR" ? "Total TTC à votre crédit" : type === "FACTURE" ? "Net à payer TTC" : "Total TTC", m(totaux.ttc), true);

  const bloc = (s: string, gras = false, taille = 8.5, couleur = ENCRE) => {
    police(gras, taille, couleur);
    place(doc.heightOfString(txt(s), { width: L }) + 6);
    police(gras, taille, couleur).text(txt(s), M, doc.y, { width: L });
    doc.y += 5;
  };
  doc.y += 8;
  if (v.pays === "MA" && (type === "FACTURE" || type === "AVOIR")) bloc(`${type === "FACTURE" ? "Arrêtée la présente facture" : "Arrêté le présent avoir"} à la somme de : ${montantEnLettres(totaux.ttc, v.devise)} TTC.`, true, 9);
  if (d.notes) bloc(d.notes, false, 9);
  if (type === "FACTURE" && v.iban) bloc(`Règlement par virement : ${[v.banque, `${v.pays === "MA" ? "RIB" : "IBAN"} ${v.iban}`, v.bic && `BIC ${v.bic}`].filter(Boolean).join("  •  ")}`, false, 9);
  for (const x of mentions(d, v, a)) bloc(x, false, 8, GRIS);
  if (type === "DEVIS") {
    place(80);
    doc.y += 12;
    police(false, 8.5, GRIS).text(txt("Bon pour accord : date, nom, signature et cachet"), M + 260, doc.y, { width: L - 260 });
    doc.rect(M + 260, doc.y + 4, L - 260, 52).lineWidth(0.5).strokeColor(TRAIT).stroke();
  }

  // Pied de page
  const { start, count } = doc.bufferedPageRange();
  for (let i = start; i < start + count; i++) {
    doc.switchToPage(i);
    doc.moveTo(M, 841.89 - 62).lineTo(M + L, 841.89 - 62).lineWidth(0.5).strokeColor(TRAIT).stroke();
    const pied = [
      [[v.nom, v.formeJuridique].filter(Boolean).join(" "), v.capital && `au capital de ${v.capital}`].filter(Boolean).join(" "), identifiantsVendeur(v), v.piedDePage,
    ].filter(Boolean).join("\n");
    police(false, 7.5, GRIS).text(txt(pied), M, 841.89 - 56, { width: L - 60, height: 40, ellipsis: true });
    doc.text(`${i + 1} / ${count}`, M + L - 50, 841.89 - 56, { width: 50, align: "right", lineBreak: false });
  }
  doc.end();
  return fini;
}
