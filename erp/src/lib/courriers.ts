// Textes proposés pour les emails aux clients ; l'utilisateur peut les modifier avant l'envoi.
import { formatDate } from "./dates";

export type Courrier = { sujet: string; message: string };
type Signature = { utilisateur: string; societe: string };
const signature = (s: Signature) => `Cordialement,\n${s.utilisateur}\n${s.societe}`;

const RELANCES = [
  ["Rappel de paiement", "Sauf erreur de notre part, la facture ci-dessous reste impayée. Il s'agit peut-être d'un oubli : merci de procéder à son règlement."],
  ["Deuxième relance", "Malgré notre précédent rappel, la facture ci-dessous reste impayée. Merci de la régler sous 8 jours."],
  ["Dernière relance avant mise en demeure", "Malgré nos relances, la facture ci-dessous reste impayée. Sans règlement sous 8 jours, nous engagerons une mise en demeure."],
];
export function courrierRelance(f: { numero: string | null; dateEmission: Date | null; dateEcheance: Date | null; dejaRelancee: number; resteDu: string }, s: Signature): Courrier {
  const [objet, texte] = RELANCES[Math.min(2, f.dejaRelancee)];
  return {
    sujet: `${objet} : facture ${f.numero}`,
    message: `Bonjour,\n\n${texte}\n\nFacture ${f.numero} du ${formatDate(f.dateEmission)}\nÉchéance : ${formatDate(f.dateEcheance)}\nReste dû : ${f.resteDu}\n\n${signature(s)}`,
  };
}
export function courrierDocument(d: { type: string; numero: string | null; dateEcheance: Date | null; total: string }, s: Signature): Courrier {
  const n = d.numero;
  const textes: Record<string, [string, string]> = {
    DEVIS: [`Devis ${n}`, `Veuillez trouver ci-joint notre devis ${n}, d'un montant de ${d.total} TTC, valable jusqu'au ${formatDate(d.dateEcheance)}.\n\nPour l'accepter, il suffit de nous le renvoyer signé.`],
    COMMANDE: [`Commande ${n}`, `Nous confirmons votre commande ${n}, d'un montant de ${d.total} TTC. Vous en trouverez le détail ci-joint.`],
    FACTURE: [`Facture ${n}`, `Veuillez trouver ci-joint la facture ${n}, d'un montant de ${d.total} TTC (échéance : ${formatDate(d.dateEcheance)}).`],
    AVOIR: [`Avoir ${n}`, `Veuillez trouver ci-joint l'avoir ${n}, d'un montant de ${d.total} TTC.`],
  };
  const [sujet, texte] = textes[d.type];
  return { sujet: `${sujet} - ${s.societe}`, message: `Bonjour,\n\n${texte}\n\n${signature(s)}` };
}
