-- CreateTable
CREATE TABLE "Reinitialisation" (
    "jetonHash" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "expireLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reinitialisation_pkey" PRIMARY KEY ("jetonHash")
);

-- CreateIndex
CREATE INDEX "Reinitialisation_utilisateurId_idx" ON "Reinitialisation"("utilisateurId");

-- AddForeignKey
ALTER TABLE "Reinitialisation" ADD CONSTRAINT "Reinitialisation_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;
