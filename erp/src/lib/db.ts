import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Client brut, NON cloisonné : réservé à la connexion et aux comptes. Ailleurs, basePour(). */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

const MODELES_CLOISONNES = new Set([
  "Client", "Article", "Document", "LigneDocument", "Reglement", "Relance", "Compteur", "Evenement", "Invitation", "Adhesion",
]);
const AVEC_FILTRE = new Set([
  "findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy",
  "update", "updateMany", "updateManyAndReturn", "delete", "deleteMany",
]);

/**
 * Accès à la base limité à une société : le filtre societeId est ajouté à chaque requête, même
 * si l'appelant l'oublie. Seules les requêtes SQL brutes doivent le porter explicitement.
 */
export function basePour(societeId: string) {
  return prisma.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!MODELES_CLOISONNES.has(model)) return query(args);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const a = { ...(args as any) };
          if (AVEC_FILTRE.has(operation)) {
            a.where = { ...a.where, societeId };
          } else if (operation === "create") {
            a.data = { ...a.data, societeId };
          } else if (operation === "createMany" || operation === "createManyAndReturn") {
            a.data = [a.data].flat().map((d: object) => ({ ...d, societeId }));
          } else {
            throw new Error(`Opération ${operation} non prévue sur ${model} (cloisonnement).`);
          }
          return query(a);
        },
      },
    },
  });
}
export type Base = ReturnType<typeof basePour>;
export type Tx = Omit<Base, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends" | "$use">;
