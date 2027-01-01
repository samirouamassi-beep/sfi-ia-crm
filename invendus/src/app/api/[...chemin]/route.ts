// API de l'application mobile. Session par en-tête Authorization uniquement : les cookies du site
// sont ignorés, donc aucun autre site ne peut agir au nom d'un visiteur connecté.
import { enregistrerCommerce } from "@/lib/commerces";
import * as comptes from "@/lib/comptes";
import { ErreurMetier } from "@/lib/erreurs";
import { TYPES_COMMERCE } from "@/lib/listes";
import * as paniers from "@/lib/paniers";
import { lirePosition } from "@/lib/format";
import { maintenant } from "@/lib/temps";
import { vueMoi, vueOffre, vueReservation, vueTableau } from "@/lib/vues";

type Corps = Record<string, unknown>;
class ErreurHttp extends Error {
  constructor(readonly statut: number, message: string) { super(message); }
}
const texte = (v: unknown) => (typeof v === "string" ? v : "");
const jetonDe = (r: Request) => /^Bearer (\S+)$/.exec(r.headers.get("authorization") ?? "")?.[1];

async function exiger(r: Request) {
  const jeton = jetonDe(r);
  const u = jeton ? await comptes.lireSession(jeton) : null;
  if (!u) throw new ErreurHttp(401, "Connectez-vous pour continuer.");
  return u;
}
async function lireCorps(r: Request): Promise<Corps> {
  const c = await r.json().catch(() => null);
  if (!c || typeof c !== "object" || Array.isArray(c)) throw new ErreurHttp(400, "Requête invalide.");
  return c;
}

async function traiter(r: Request, chemin: string[]): Promise<unknown> {
  const [ressource, id, action] = chemin;
  const ref = maintenant();
  switch (`${r.method} ${[ressource, id && ":id", action].filter(Boolean).join("/")}`) {
    case "POST connexion": {
      const c = await lireCorps(r);
      return { jeton: await comptes.connecter(texte(c.email), texte(c.motDePasse)) };
    }
    case "POST inscription":
      return { jeton: await comptes.inscrire(await lireCorps(r)) };
    case "POST deconnexion": {
      const jeton = jetonDe(r);
      if (jeton) await comptes.fermerSession(jeton);
      return {};
    }
    case "GET moi":
      return vueMoi(await exiger(r));
    case "DELETE moi": {
      const u = await exiger(r);
      await comptes.supprimerCompte(u.id, texte((await lireCorps(r)).motDePasse));
      return {};
    }
    case "GET offres": {
      const q = new URL(r.url).searchParams;
      const position = lirePosition(q.get("lat"), q.get("lng"));
      const [offres, villes] = await Promise.all([
        paniers.offresDuMoment({ ville: q.get("ville") ?? "", type: q.get("type") ?? "", position }, ref), paniers.villesActives(ref),
      ]);
      return { offres: offres.map((p) => vueOffre(p, ref)), villes: villes.map((v) => v.ville), types: TYPES_COMMERCE };
    }
    case "GET offres/:id": {
      const p = await paniers.lirePanier(id);
      if (!p) throw new ErreurHttp(404, "Cette offre n'existe plus.");
      return vueOffre(p, ref);
    }
    case "GET reservations":
      return (await paniers.reservationsClient((await exiger(r)).id)).map((x) => vueReservation(x, ref));
    case "POST reservations": {
      const u = await exiger(r);
      const c = await lireCorps(r);
      return { id: (await paniers.reserver(u.id, texte(c.offreId), c.quantite)).id };
    }
    case "POST reservations/:id/annuler":
      await paniers.annulerReservation((await exiger(r)).id, id);
      return {};
    case "POST reservations/:id/remis":
      await paniers.cloturerReservation((await exiger(r)).id, id, "RECUPEREE");
      return {};
    case "POST reservations/:id/absent":
      await paniers.cloturerReservation((await exiger(r)).id, id, "ABSENT");
      return {};
    case "PUT commerce": {
      const u = await exiger(r);
      await enregistrerCommerce(u.id, await lireCorps(r));
      return {};
    }
    case "GET commerce": {
      const { commerce } = await exiger(r);
      if (!commerce) throw new ErreurHttp(404, "Aucun commerce enregistré.");
      const [t, modele] = await Promise.all([paniers.tableauCommerce(commerce, ref), paniers.dernierPanier(commerce.id)]);
      return vueTableau(t, modele, commerce.pays, ref);
    }
    case "POST paniers":
      return { id: (await paniers.publierPanier((await exiger(r)).id, await lireCorps(r))).id };
    case "POST paniers/:id/retirer":
      await paniers.retirerPanier((await exiger(r)).id, id);
      return {};
  }
  throw new ErreurHttp(404, "Adresse inconnue.");
}

async function route(r: Request, { params }: RouteContext<"/api/[...chemin]">) {
  const entetes = { "Cache-Control": "no-store" };
  try {
    return Response.json(await traiter(r, (await params).chemin), { headers: entetes });
  } catch (e) {
    if (e instanceof ErreurMetier) return Response.json({ erreur: e.message }, { status: 422, headers: entetes });
    if (e instanceof ErreurHttp) return Response.json({ erreur: e.message }, { status: e.statut, headers: entetes });
    console.error(e);
    return Response.json({ erreur: "Erreur du serveur. Réessayez dans un instant." }, { status: 500, headers: entetes });
  }
}
export { route as GET, route as POST, route as PUT, route as DELETE };
