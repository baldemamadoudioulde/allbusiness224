-- allbusiness224 : location de véhicules en Guinée
-- Un véhicule ne peut jamais être loué deux fois sur la même période : garanti en base (contrainte d'exclusion).
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE utilisateurs (
  id                 bigserial PRIMARY KEY,
  role               text NOT NULL CHECK (role IN ('client', 'agent', 'admin')),
  prenom             text NOT NULL,
  nom                text NOT NULL,
  telephone          text NOT NULL UNIQUE,
  email              text,
  entreprise         text,
  mot_de_passe_hash  text NOT NULL,
  actif              boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX utilisateurs_email_unique ON utilisateurs (lower(email)) WHERE email IS NOT NULL;

CREATE TABLE sessions (
  empreinte       text PRIMARY KEY,
  utilisateur_id  bigint NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  expire_at       timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_utilisateur ON sessions (utilisateur_id);

CREATE TABLE codes_reinitialisation (
  id              bigserial PRIMARY KEY,
  utilisateur_id  bigint NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  code_hash       text NOT NULL,
  essais          int NOT NULL DEFAULT 0,
  utilise         boolean NOT NULL DEFAULT false,
  expire_at       timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tentatives (
  id          bigserial PRIMARY KEY,
  cle         text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tentatives_cle ON tentatives (cle, created_at);

CREATE TABLE parametres (
  cle         text PRIMARY KEY,
  valeur      text NOT NULL,
  updated_by  bigint REFERENCES utilisateurs(id) ON DELETE SET NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sms (
  id          bigserial PRIMARY KEY,
  telephone   text NOT NULL,
  message     text NOT NULL,
  motif       text NOT NULL,
  statut      text NOT NULL CHECK (statut IN ('envoye', 'echec', 'simule')),
  erreur      text,
  reference   text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Agences (points de retrait et de retour)
CREATE TABLE agences (
  id          text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{2,40}$'),
  nom         text NOT NULL,
  ville       text NOT NULL,
  adresse     text NOT NULL,
  telephone   text,
  horaires    text NOT NULL DEFAULT 'Lun.–sam. 8 h – 19 h',
  aeroport    boolean NOT NULL DEFAULT false,
  active      boolean NOT NULL DEFAULT true,
  ordre       int NOT NULL DEFAULT 0
);

-- Catégories de véhicules (classement inspiré des grands loueurs : du plus économique au plus haut de gamme)
CREATE TABLE categories (
  id             text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{2,40}$'),
  nom            text NOT NULL,
  description    text NOT NULL,
  age_minimum    int NOT NULL DEFAULT 21 CHECK (age_minimum BETWEEN 18 AND 35),
  permis_annees  int NOT NULL DEFAULT 2 CHECK (permis_annees BETWEEN 0 AND 10),
  ordre          int NOT NULL DEFAULT 0
);

CREATE TABLE vehicules (
  id                   bigserial PRIMARY KEY,
  categorie_id         text NOT NULL REFERENCES categories(id),
  agence_id            text NOT NULL REFERENCES agences(id),
  marque               text NOT NULL,
  modele               text NOT NULL,
  annee                int NOT NULL CHECK (annee BETWEEN 1990 AND 2100),
  immatriculation      text NOT NULL UNIQUE,
  couleur              text NOT NULL DEFAULT 'Blanc',
  transmission         text NOT NULL CHECK (transmission IN ('manuelle', 'automatique')),
  carburant            text NOT NULL CHECK (carburant IN ('essence', 'diesel', 'hybride', 'electrique')),
  places               int NOT NULL CHECK (places BETWEEN 2 AND 35),
  portes               int NOT NULL DEFAULT 4 CHECK (portes BETWEEN 2 AND 6),
  bagages              int NOT NULL DEFAULT 2 CHECK (bagages BETWEEN 0 AND 20),
  climatisation        boolean NOT NULL DEFAULT true,
  quatre_roues         boolean NOT NULL DEFAULT false,
  equipements          text[] NOT NULL DEFAULT '{}',
  description          text NOT NULL DEFAULT '',
  prix_jour            int NOT NULL CHECK (prix_jour >= 50000),
  caution              int NOT NULL DEFAULT 0 CHECK (caution >= 0),
  km_inclus_jour       int NOT NULL DEFAULT 250 CHECK (km_inclus_jour >= 0),   -- 0 = kilométrage illimité
  prix_km_supp         int NOT NULL DEFAULT 2500 CHECK (prix_km_supp >= 0),
  chauffeur_obligatoire boolean NOT NULL DEFAULT false,
  kilometrage          int NOT NULL DEFAULT 0 CHECK (kilometrage >= 0),
  photo                text,
  statut               text NOT NULL DEFAULT 'disponible' CHECK (statut IN ('disponible', 'maintenance', 'retire')),
  assurance_fin        date,
  visite_technique_fin date,
  vedette              boolean NOT NULL DEFAULT false,
  created_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX vehicules_recherche ON vehicules (statut, categorie_id, agence_id);

CREATE TABLE reservations (
  id                   bigserial PRIMARY KEY,
  reference            text NOT NULL UNIQUE,
  client_id            bigint NOT NULL REFERENCES utilisateurs(id),
  vehicule_id          bigint NOT NULL REFERENCES vehicules(id),
  agence_depart_id     text NOT NULL REFERENCES agences(id),
  agence_retour_id     text NOT NULL REFERENCES agences(id),
  debut                timestamptz NOT NULL,
  fin                  timestamptz NOT NULL,
  -- Période bloquée : la location plus 2 heures de préparation (nettoyage, contrôle) avant le client suivant
  periode              tstzrange,   -- calculée par le déclencheur reservations_periode
  zone                 text NOT NULL DEFAULT 'conakry' CHECK (zone IN ('conakry', 'interieur')),
  avec_chauffeur       boolean NOT NULL DEFAULT false,
  options              text[] NOT NULL DEFAULT '{}',
  adresse_livraison    text,
  -- Conducteur (exigé sans chauffeur)
  conducteur_nom       text NOT NULL,
  conducteur_telephone text NOT NULL,
  conducteur_naissance date,
  permis_numero        text,
  permis_date          date,
  -- Montants figés au moment de la réservation (GNF, TTC)
  jours                int NOT NULL CHECK (jours >= 1),
  detail_prix          jsonb NOT NULL,
  montant_total        bigint NOT NULL CHECK (montant_total >= 0),
  caution              int NOT NULL DEFAULT 0,
  frais_supplementaires bigint NOT NULL DEFAULT 0,
  -- Paiement
  mode_paiement        text NOT NULL CHECK (mode_paiement IN ('agence', 'orange_money', 'mtn_momo', 'virement')),
  paiement_reference   text,
  paiement_statut      text NOT NULL DEFAULT 'non_paye' CHECK (paiement_statut IN ('non_paye', 'a_verifier', 'paye', 'rembourse')),
  -- Cycle de vie
  statut               text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'confirmee', 'en_cours', 'terminee', 'annulee')),
  km_depart            int,
  km_retour            int,
  carburant_depart     int CHECK (carburant_depart BETWEEN 0 AND 8),
  carburant_retour     int CHECK (carburant_retour BETWEEN 0 AND 8),
  remise_at            timestamptz,
  retour_at            timestamptz,
  motif_annulation     text,
  annulee_par          text CHECK (annulee_par IN ('client', 'agence')),
  note_client          text,
  note_interne         text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CHECK (fin > debut),
  CHECK (avec_chauffeur OR (permis_numero IS NOT NULL AND permis_date IS NOT NULL AND conducteur_naissance IS NOT NULL)),
  CONSTRAINT reservations_sans_chevauchement EXCLUDE USING gist (vehicule_id WITH =, periode WITH &&)
    WHERE (statut IN ('en_attente', 'confirmee', 'en_cours'))
);
-- (une colonne générée est impossible ici : l'addition d'un intervalle à un timestamptz n'est pas « immutable »)
CREATE FUNCTION reservations_periode() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.periode := tstzrange(NEW.debut, NEW.fin + interval '2 hours', '[)');
  RETURN NEW;
END $$;
CREATE TRIGGER reservations_periode BEFORE INSERT OR UPDATE OF debut, fin ON reservations
  FOR EACH ROW EXECUTE FUNCTION reservations_periode();
CREATE INDEX reservations_client ON reservations (client_id, created_at DESC);
CREATE INDEX reservations_statut ON reservations (statut, debut);

-- Historique des changements d'une réservation (qui, quand, quoi)
CREATE TABLE reservations_journal (
  id              bigserial PRIMARY KEY,
  reservation_id  bigint NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  utilisateur_id  bigint REFERENCES utilisateurs(id) ON DELETE SET NULL,
  action          text NOT NULL,
  detail          text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reservations_journal_res ON reservations_journal (reservation_id, created_at);

-- Demandes reçues : devis entreprise / longue durée, contact
CREATE TABLE demandes (
  id          bigserial PRIMARY KEY,
  type        text NOT NULL CHECK (type IN ('entreprise', 'contact')),
  nom         text NOT NULL,
  entreprise  text,
  telephone   text NOT NULL,
  email       text,
  besoin      text,
  vehicules   int,
  duree       text,
  message     text NOT NULL,
  traitee     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
