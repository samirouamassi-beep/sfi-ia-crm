-- CreateTable
CREATE TABLE "Societe" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "formeJuridique" TEXT,
    "pays" TEXT NOT NULL,
    "devise" TEXT NOT NULL,
    "capital" TEXT,
    "adresse" TEXT,
    "codePostal" TEXT,
    "ville" TEXT,
    "telephone" TEXT,
    "email" TEXT,
    "siteWeb" TEXT,
    "ice" TEXT,
    "identifiantFiscal" TEXT,
    "registreCommerce" TEXT,
    "taxeProfessionnelle" TEXT,
    "cnss" TEXT,
    "siret" TEXT,
    "tvaIntra" TEXT,
    "regimeTva" TEXT NOT NULL DEFAULT 'Normal',
    "mentionExoneration" TEXT,
    "tvaSurDebits" BOOLEAN NOT NULL DEFAULT false,
    "delaiPaiement" INTEGER NOT NULL DEFAULT 30,
    "tauxPenalites" DECIMAL(5,2),
    "banque" TEXT,
    "iban" TEXT,
    "bic" TEXT,
    "piedDePage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Societe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Utilisateur" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "motDePasseHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Utilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Adhesion" (
    "id" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Adhesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "jetonHash" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("jetonHash")
);

-- CreateTable
CREATE TABLE "TentativeConnexion" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TentativeConnexion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invitation" (
    "id" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "jetonHash" TEXT NOT NULL,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "accepteeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "pays" TEXT NOT NULL DEFAULT 'MA',
    "contact" TEXT,
    "email" TEXT,
    "telephone" TEXT,
    "adresse" TEXT,
    "codePostal" TEXT,
    "ville" TEXT,
    "ice" TEXT,
    "identifiantFiscal" TEXT,
    "siren" TEXT,
    "tvaIntra" TEXT,
    "delaiPaiement" INTEGER,
    "notes" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Article" (
    "id" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "designation" TEXT NOT NULL,
    "description" TEXT,
    "nature" TEXT NOT NULL,
    "unite" TEXT NOT NULL DEFAULT 'unité',
    "prixHt" DECIMAL(14,2) NOT NULL,
    "tauxTva" DECIMAL(4,2) NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Article_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "statut" TEXT NOT NULL,
    "numero" TEXT,
    "clientId" TEXT NOT NULL,
    "origineId" TEXT,
    "acompte" BOOLEAN NOT NULL DEFAULT false,
    "objet" TEXT,
    "referenceClient" TEXT,
    "dateEmission" DATE,
    "dateEcheance" DATE,
    "dateLivraison" DATE,
    "delaiJours" INTEGER NOT NULL DEFAULT 30,
    "motifExoneration" TEXT,
    "notes" TEXT,
    "totalHt" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalTva" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalTtc" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "solde" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "vendeur" JSONB,
    "acheteur" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneDocument" (
    "id" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "articleId" TEXT,
    "ordre" INTEGER NOT NULL,
    "designation" TEXT NOT NULL,
    "nature" TEXT NOT NULL DEFAULT 'Service',
    "unite" TEXT NOT NULL DEFAULT 'unité',
    "quantite" DECIMAL(14,3) NOT NULL,
    "prixHt" DECIMAL(14,2) NOT NULL,
    "remise" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "tauxTva" DECIMAL(4,2) NOT NULL,
    "totalHt" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "LigneDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reglement" (
    "id" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "factureId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "montant" DECIMAL(14,2) NOT NULL,
    "mode" TEXT NOT NULL,
    "reference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Reglement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Relance" (
    "id" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "factureId" TEXT NOT NULL,
    "niveau" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Relance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Compteur" (
    "societeId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "annee" INTEGER NOT NULL,
    "dernier" INTEGER NOT NULL,

    CONSTRAINT "Compteur_pkey" PRIMARY KEY ("societeId","type","annee")
);

-- CreateTable
CREATE TABLE "Evenement" (
    "id" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "utilisateurId" TEXT,
    "documentId" TEXT,
    "action" TEXT NOT NULL,
    "le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Evenement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Utilisateur_email_key" ON "Utilisateur"("email");

-- CreateIndex
CREATE INDEX "Adhesion_utilisateurId_idx" ON "Adhesion"("utilisateurId");

-- CreateIndex
CREATE UNIQUE INDEX "Adhesion_societeId_utilisateurId_key" ON "Adhesion"("societeId", "utilisateurId");

-- CreateIndex
CREATE INDEX "Session_utilisateurId_idx" ON "Session"("utilisateurId");

-- CreateIndex
CREATE INDEX "TentativeConnexion_email_le_idx" ON "TentativeConnexion"("email", "le");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_jetonHash_key" ON "Invitation"("jetonHash");

-- CreateIndex
CREATE INDEX "Invitation_societeId_idx" ON "Invitation"("societeId");

-- CreateIndex
CREATE INDEX "Client_societeId_nom_idx" ON "Client"("societeId", "nom");

-- CreateIndex
CREATE UNIQUE INDEX "Client_societeId_id_key" ON "Client"("societeId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Article_societeId_id_key" ON "Article"("societeId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Article_societeId_reference_key" ON "Article"("societeId", "reference");

-- CreateIndex
CREATE INDEX "Document_societeId_type_statut_idx" ON "Document"("societeId", "type", "statut");

-- CreateIndex
CREATE INDEX "Document_societeId_clientId_idx" ON "Document"("societeId", "clientId");

-- CreateIndex
CREATE INDEX "Document_societeId_origineId_idx" ON "Document"("societeId", "origineId");

-- CreateIndex
CREATE UNIQUE INDEX "Document_societeId_id_key" ON "Document"("societeId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Document_societeId_type_numero_key" ON "Document"("societeId", "type", "numero");

-- CreateIndex
CREATE INDEX "LigneDocument_societeId_documentId_idx" ON "LigneDocument"("societeId", "documentId");

-- CreateIndex
CREATE INDEX "Reglement_societeId_factureId_idx" ON "Reglement"("societeId", "factureId");

-- CreateIndex
CREATE INDEX "Reglement_societeId_date_idx" ON "Reglement"("societeId", "date");

-- CreateIndex
CREATE INDEX "Relance_societeId_factureId_idx" ON "Relance"("societeId", "factureId");

-- CreateIndex
CREATE INDEX "Evenement_societeId_documentId_idx" ON "Evenement"("societeId", "documentId");

-- CreateIndex
CREATE INDEX "Evenement_societeId_le_idx" ON "Evenement"("societeId", "le");

-- AddForeignKey
ALTER TABLE "Adhesion" ADD CONSTRAINT "Adhesion_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "Societe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Adhesion" ADD CONSTRAINT "Adhesion_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "Societe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "Societe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "Societe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Article" ADD CONSTRAINT "Article_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "Societe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "Societe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_societeId_clientId_fkey" FOREIGN KEY ("societeId", "clientId") REFERENCES "Client"("societeId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_societeId_origineId_fkey" FOREIGN KEY ("societeId", "origineId") REFERENCES "Document"("societeId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneDocument" ADD CONSTRAINT "LigneDocument_societeId_documentId_fkey" FOREIGN KEY ("societeId", "documentId") REFERENCES "Document"("societeId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneDocument" ADD CONSTRAINT "LigneDocument_societeId_articleId_fkey" FOREIGN KEY ("societeId", "articleId") REFERENCES "Article"("societeId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reglement" ADD CONSTRAINT "Reglement_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "Societe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reglement" ADD CONSTRAINT "Reglement_societeId_factureId_fkey" FOREIGN KEY ("societeId", "factureId") REFERENCES "Document"("societeId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Relance" ADD CONSTRAINT "Relance_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "Societe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Relance" ADD CONSTRAINT "Relance_societeId_factureId_fkey" FOREIGN KEY ("societeId", "factureId") REFERENCES "Document"("societeId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Compteur" ADD CONSTRAINT "Compteur_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "Societe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evenement" ADD CONSTRAINT "Evenement_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "Societe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evenement" ADD CONSTRAINT "Evenement_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Inaltérabilité : une facture ou un avoir validé ne peut plus être modifié ni supprimé.
-- Seul le solde (règlements, avoirs imputés) évolue.
CREATE FUNCTION proteger_document_valide() RETURNS trigger AS $$
BEGIN
  IF OLD.type IN ('FACTURE', 'AVOIR') AND OLD.statut <> 'Brouillon' THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Le document % est validé : suppression interdite', OLD.numero;
    END IF;
    IF (to_jsonb(NEW) - 'solde' - 'updatedAt') IS DISTINCT FROM (to_jsonb(OLD) - 'solde' - 'updatedAt') THEN
      RAISE EXCEPTION 'Le document % est validé : modification interdite', OLD.numero;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER document_inalterable BEFORE UPDATE OR DELETE ON "Document"
  FOR EACH ROW EXECUTE FUNCTION proteger_document_valide();

CREATE FUNCTION proteger_ligne_validee() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'INSERT' AND EXISTS (
    SELECT 1 FROM "Document" d WHERE d.id = OLD."documentId" AND d.type IN ('FACTURE', 'AVOIR') AND d.statut <> 'Brouillon'
  ) THEN
    RAISE EXCEPTION 'Document validé : lignes non modifiables';
  END IF;
  IF TG_OP <> 'DELETE' AND EXISTS (
    SELECT 1 FROM "Document" d WHERE d.id = NEW."documentId" AND d.type IN ('FACTURE', 'AVOIR') AND d.statut <> 'Brouillon'
  ) THEN
    RAISE EXCEPTION 'Document validé : lignes non modifiables';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ligne_inalterable BEFORE INSERT OR UPDATE OR DELETE ON "LigneDocument"
  FOR EACH ROW EXECUTE FUNCTION proteger_ligne_validee();
