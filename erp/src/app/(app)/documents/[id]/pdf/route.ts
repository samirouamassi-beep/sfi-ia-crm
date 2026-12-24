import { contexte } from "@/lib/contexte";
import { pdfDuDocument } from "@/lib/envois";

export async function GET(_: Request, { params }: RouteContext<"/documents/[id]/pdf">) {
  const ctx = await contexte();
  const r = await pdfDuDocument(ctx.societeId, (await params).id);
  if (!r) return new Response("Document introuvable", { status: 404 });
  return new Response(new Uint8Array(r.pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${r.nom}"`, "Cache-Control": "private, no-store" },
  });
}
