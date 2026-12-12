-- Notifications push : appareils abonnés (navigateur / application installée, Android natif, iPhone natif)
CREATE TABLE IF NOT EXISTS abonnements_push (
  id              bigserial PRIMARY KEY,
  utilisateur_id  bigint NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  canal           text NOT NULL CHECK (canal IN ('web', 'fcm', 'apns')),
  adresse         text NOT NULL UNIQUE,          -- endpoint web push, ou jeton FCM / APNs
  cle_p256dh      text,
  cle_auth        text,
  langue          text NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'en')),
  appareil        text,
  echecs          int NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now(),
  utilise_at      timestamptz
);
CREATE INDEX IF NOT EXISTS abonnements_push_utilisateur ON abonnements_push (utilisateur_id);

-- Journal des notifications envoyées (onglet Journal de l'administration)
CREATE TABLE IF NOT EXISTS push_journal (
  id              bigserial PRIMARY KEY,
  utilisateur_id  bigint REFERENCES utilisateurs(id) ON DELETE SET NULL,
  motif           text NOT NULL,
  titre           text NOT NULL,
  appareils       int NOT NULL DEFAULT 0,
  reussis         int NOT NULL DEFAULT 0,
  erreur          text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_journal_date ON push_journal (created_at DESC);

-- Rappels envoyés la veille du départ et la veille du retour (une seule fois)
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS rappel_depart_at timestamptz;
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS rappel_retour_at timestamptz;
