import Link from "next/link";
import { Badge, boutonPrincipal, boutonSecondaire, Carte, droite, EnTete, inputClass, lienClass, Pagination, tdClass, thClass, Vide } from "@/components/ui";
import { centimes } from "@/lib/calculs";
import { contexte } from "@/lib/contexte";
import { formatMontant } from "@/lib/format";
import { lireParams } from "@/lib/liste-url";

export const metadata = { title: "Clients" };
const TAILLE = 50;

export default async function Page({ searchParams }: PageProps<"/clients">) {
  const ctx = await contexte();
  const { q, page, lien, params } = lireParams(await searchParams, "/clients");
  const archives = params.archives === "1";
  const contient = { contains: q, mode: "insensitive" as const };
  const where = { actif: !archives, ...(q && { OR: [{ nom: contient }, { ville: contient }, { ice: contient }, { siren: contient }, { contact: contient }] }) };
  const [clients, total] = await Promise.all([
    ctx.base.client.findMany({ where, orderBy: { nom: "asc" }, skip: (page - 1) * TAILLE, take: TAILLE }),
    ctx.base.client.count({ where }),
  ]);
  const soldes = await ctx.base.document.groupBy({ by: ["clientId"], where: { type: "FACTURE", statut: "Validée", clientId: { in: clients.map((c) => c.id) } }, _sum: { solde: true } });
  const solde = new Map(soldes.map((s) => [s.clientId, centimes(s._sum.solde ?? 0)]));
  return (
    <>
      <EnTete titre="Clients" sousTitre={`${total} client${total > 1 ? "s" : ""}${archives ? " archivé" + (total > 1 ? "s" : "") : ""}`} actions={ctx.peut("tiers") && <Link href="/clients/nouveau" className={boutonPrincipal}>Nouveau client</Link>} />
      <Carte>
        <form className="mb-3 flex flex-wrap items-center gap-2">
          <input name="q" defaultValue={q} placeholder="Nom, ville, ICE, SIREN…" aria-label="Rechercher un client" className={`${inputClass} mt-0! max-w-xs`} />
          {archives && <input type="hidden" name="archives" value="1" />}
          <button className={boutonSecondaire}>Rechercher</button>
          <Link href={archives ? "/clients" : "/clients?archives=1"} className={`ml-auto text-sm ${lienClass}`}>{archives ? "Voir les actifs" : "Voir les archivés"}</Link>
        </form>
        {clients.length === 0 ? <Vide>{q ? "Aucun client ne correspond." : "Aucun client pour l'instant."}</Vide> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-200"><th className={thClass}>Client</th><th className={thClass}>Type</th><th className={thClass}>Ville</th><th className={thClass}>Contact</th><th className={`${thClass} text-right!`}>Reste dû</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {clients.map((c) => (
                  <tr key={c.id}>
                    <td className={tdClass}><Link href={`/clients/${c.id}`} className={lienClass}>{c.nom}</Link></td>
                    <td className={tdClass}><Badge>{c.type}</Badge></td>
                    <td className={tdClass}>{c.ville}</td>
                    <td className={tdClass}>{c.contact}</td>
                    <td className={`${tdClass} ${droite}`}>{formatMontant(solde.get(c.id) ?? 0, ctx.societe.devise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} total={total} taille={TAILLE} lien={lien} />
      </Carte>
    </>
  );
}
