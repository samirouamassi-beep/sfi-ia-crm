import type { z } from "zod";

/** Erreur destinée à être affichée telle quelle à l'utilisateur. */
export class ErreurMetier extends Error {}

export function lire<T>(schema: z.ZodType<T>, v: unknown): T {
  const r = schema.safeParse(v);
  if (!r.success) throw new ErreurMetier(r.error.issues[0].message);
  return r.data;
}
