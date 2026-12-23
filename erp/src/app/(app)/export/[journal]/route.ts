import { calculerTotaux, centimes } from "@/lib/calculs";
import { contexte } from "@/lib/contexte";
import { cellule, csv, montantCsv } from "@/lib/csv";
import { formatDate, jour } from "@/lib/dates";
import { formatTaux } from "@/lib/format";
import type { Acheteur } from "@/lib/ventes";

export async function GET(request: Request, { params }: RouteContext<"/export/[journal]">) {
  const ctx = await contexte();
  const { journal } = await params;
  if (!ctx.peut("export")) return new Response("Accès refusé", { status: 403 });
  const sp = new URL(request.url).searchParams;
  const du = jour(sp.get("du")), au = jour(sp.get("au"));
  if (!du || !au || du > au) return new Response("Période invalide", { status: 400 });

  let lignes: string[][];
  if (journal === "ventes") {
    const docs = await ctx.base.document.findMany({
      where: { type: { in: ["FACTURE", "AVOIR"] }, numero: { not: null }, dateEmission: { gte: du, lte: au } },
      include: { lignes: true, origine: { select: { numero: true, type: true } } },
      orderBy: [{ dateEmission: "asc" }, { type: "desc" }, { numero: "asc" }],
    });
    lignes = [["Date", "Type", "Numéro", "Facture d'origine", "Client", "ICE / SIREN", "Taux TVA", "Base HT", "TVA", "TTC", "Échéance", "Devise"]];
    for (const d of docs) {
      const a = d.acheteur as Acheteur;
      const signe = d.type === "AVOIR" ? -1 : 1;
      for (const v of calculerTotaux(d.lignes).ventilation)
        lignes.push([
          formatDate(d.dateEmission), d.type === "AVOIR" ? "Avoir" : d.acompte ? "Facture d'acompte" : "Facture", d.numero!, d.type === "AVOIR" ? (d.origine?.numero ?? "") : "",
          cellule(a.nom), cellule(a.ice ?? a.siren ?? ""), formatTaux(v.taux).replace(/\s/g, " "), montantCsv(signe * v.base), montantCsv(signe * v.tva), montantCsv(signe * (v.base + v.tva)),
          d.dateEcheance ? formatDate(d.dateEcheance) : "", ctx.societe.devise,
        ]);
    }
  } else if (journal === "reglements") {
    const r = await ctx.base.reglement.findMany({
      where: { date: { gte: du, lte: au } }, include: { facture: { select: { numero: true, client: { select: { nom: true } } } } }, orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    });
    lignes = [["Date", "Facture", "Client", "Mode", "Référence", "Montant", "Devise"], ...r.map((x) => [
      formatDate(x.date), x.facture.numero!, cellule(x.facture.client.nom), x.mode, cellule(x.reference ?? ""), montantCsv(centimes(x.montant)), ctx.societe.devise,
    ])];
  } else return new Response("Export inconnu", { status: 404 });

  return new Response(csv(lignes), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${journal}_${sp.get("du")}_${sp.get("au")}.csv"`, "Cache-Control": "private, no-store" },
  });
}
