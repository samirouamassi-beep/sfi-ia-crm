import Link from "next/link";
import { boutonPrincipal, boutonSecondaire, Carte, droite, EnTete, inputClass, lienClass, Pagination, tdClass, thClass, Vide } from "@/components/ui";
import { centimes } from "@/lib/calculs";
import { contexte } from "@/lib/contexte";
import { formatMontant, formatTaux } from "@/lib/format";
import { lireParams } from "@/lib/liste-url";

export const metadata = { title: "Articles" };
const TAILLE = 50;

export default async function Page({ searchParams }: PageProps<"/articles">) {
  const ctx = await contexte();
  const { q, page, lien, params } = lireParams(await searchParams, "/articles");
  const archives = params.archives === "1";
  const contient = { contains: q, mode: "insensitive" as const };
  const where = { actif: !archives, ...(q && { OR: [{ reference: contient }, { designation: contient }] }) };
  const [articles, total] = await Promise.all([
    ctx.base.article.findMany({ where, orderBy: { reference: "asc" }, skip: (page - 1) * TAILLE, take: TAILLE }),
    ctx.base.article.count({ where }),
  ]);
  return (
    <>
      <EnTete titre="Articles" sousTitre="Produits et prestations proposés à la vente" actions={ctx.peut("tiers") && <Link href="/articles/nouveau" className={boutonPrincipal}>Nouvel article</Link>} />
      <Carte>
        <form className="mb-3 flex flex-wrap items-center gap-2">
          <input name="q" defaultValue={q} placeholder="Référence ou désignation" aria-label="Rechercher un article" className={`${inputClass} mt-0! max-w-xs`} />
          {archives && <input type="hidden" name="archives" value="1" />}
          <button className={boutonSecondaire}>Rechercher</button>
          <Link href={archives ? "/articles" : "/articles?archives=1"} className={`ml-auto text-sm ${lienClass}`}>{archives ? "Voir les actifs" : "Voir les archivés"}</Link>
        </form>
        {articles.length === 0 ? <Vide>{q ? "Aucun article ne correspond." : "Aucun article pour l'instant."}</Vide> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-200"><th className={thClass}>Référence</th><th className={thClass}>Désignation</th><th className={thClass}>Nature</th><th className={thClass}>Unité</th><th className={`${thClass} text-right!`}>Prix HT</th><th className={`${thClass} text-right!`}>TVA</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {articles.map((a) => (
                  <tr key={a.id}>
                    <td className={tdClass}>{ctx.peut("tiers") ? <Link href={`/articles/${a.id}`} className={lienClass}>{a.reference}</Link> : a.reference}</td>
                    <td className={tdClass}>{a.designation}</td><td className={tdClass}>{a.nature}</td><td className={tdClass}>{a.unite}</td>
                    <td className={`${tdClass} ${droite}`}>{formatMontant(centimes(a.prixHt), ctx.societe.devise)}</td>
                    <td className={`${tdClass} ${droite}`}>{formatTaux(Number(a.tauxTva))}</td>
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
