// Donne les droits d'administration à un compte existant : npm run admin -- adresse@exemple.com
import "dotenv/config";
import { prisma } from "../src/lib/db";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Usage : npm run admin -- adresse@exemple.com");
  const r = await prisma.utilisateur.updateMany({ where: { email }, data: { admin: true } });
  if (!r.count) throw new Error("Aucun compte avec cet email : créez-le d'abord sur /inscription.");
  console.log(`${email} est administrateur.`);
}
main().catch((e) => { console.error(e.message ?? e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
