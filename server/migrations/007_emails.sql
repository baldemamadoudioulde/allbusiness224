-- E-mails de suivi des réservations (Resend) : journal des envois et choix du client
CREATE TABLE IF NOT EXISTS emails (
  id              bigserial PRIMARY KEY,
  destinataire    text NOT NULL,
  utilisateur_id  bigint REFERENCES utilisateurs(id) ON DELETE SET NULL,
  motif           text NOT NULL,
  sujet           text NOT NULL,
  statut          text NOT NULL CHECK (statut IN ('envoye', 'echec', 'simule')),
  erreur          text,
  reference       text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS emails_date ON emails (created_at DESC);

-- Le client peut refuser les e-mails de suivi depuis son espace (les SMS essentiels restent envoyés)
ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS emails_actifs boolean NOT NULL DEFAULT true;
