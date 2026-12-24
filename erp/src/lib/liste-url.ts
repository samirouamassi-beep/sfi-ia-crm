/** Lecture des paramètres d'une liste (recherche, page, filtres simples) et liens de pagination. */
export function lireParams(sp: Record<string, string | string[] | undefined>, chemin: string) {
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && v) params[k] = v;
  const page = Math.min(10_000, Math.max(1, Math.floor(Number(params.page)) || 1));
  return {
    params,
    q: (params.q ?? "").trim().slice(0, 100),
    page,
    lien: (p: number) => `${chemin}?${new URLSearchParams({ ...params, page: String(p) })}`,
  };
}
