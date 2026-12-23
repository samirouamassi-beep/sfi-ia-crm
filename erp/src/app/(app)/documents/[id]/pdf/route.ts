import { contexte } from "@/lib/contexte";
import { genererPdf } from "@/lib/pdf";
import { identiteAcheteur, identiteVendeur, type Acheteur, type Vendeur } from "@/lib/ventes";

export async function GET(_: Request, { params }: RouteContext<"/documents/[id]/pdf">) {
  const ctx = await contexte();
  const { id } = await params;
  const doc = await ctx.base.document.findFirst({
    where: { id },
    include: { client: true, lignes: { orderBy: { ordre: "asc" } }, origine: { select: { numero: true, dateEmission: true, type: true } } },
  });
  if (!doc) return new Response("Document introuvable", { status: 404 });
  const pdf = await genererPdf(doc, (doc.vendeur as Vendeur | null) ?? identiteVendeur(ctx.societe), (doc.acheteur as Acheteur | null) ?? identiteAcheteur(doc.client));
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${doc.numero ?? "brouillon"}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
