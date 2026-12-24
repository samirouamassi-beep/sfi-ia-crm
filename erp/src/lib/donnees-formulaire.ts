import type { Base } from "./db";
import { tauxAutorises } from "./listes";

/** Listes nécessaires à l'éditeur, réduites aux champs utiles au navigateur. */
export async function donneesEditeur(base: Base, societe: { pays: string; regimeTva: string; devise: string; delaiPaiement: number }, garderClient?: string) {
  const [clients, articles] = await Promise.all([
    base.client.findMany({ where: { OR: [{ actif: true }, { id: garderClient ?? "" }] }, orderBy: { nom: "asc" }, select: { id: true, nom: true, delaiPaiement: true } }),
    base.article.findMany({ where: { actif: true }, orderBy: { reference: "asc" } }),
  ]);
  return {
    clients: clients.map((c) => ({ id: c.id, nom: c.nom, delai: c.delaiPaiement ?? societe.delaiPaiement })),
    articles: articles.map((a) => ({
      id: a.id, reference: a.reference, designation: a.designation, description: a.description, nature: a.nature, unite: a.unite,
      prixHt: a.prixHt.toFixed(2), tauxTva: String(societe.regimeTva === "Franchise" ? 0 : Number(a.tauxTva)),
    })),
    taux: tauxAutorises(societe),
    franchise: societe.regimeTva === "Franchise",
    devise: societe.devise,
  };
}
