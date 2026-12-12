-- Documents commerciaux : factures pro forma, factures définitives et protocoles de partenariat.
-- Chaque document a un lien public (jeton) pour être envoyé directement au client ou au partenaire,
-- qui peut l'accepter en ligne (pro forma, protocole).

-- Numérotation continue, sans trou, par type et par année (PF-2026-0001, FA-2026-0001, PP-2026-001)
CREATE TABLE compteurs_documents (
  cle     text PRIMARY KEY,
  valeur  int NOT NULL
);

CREATE TABLE factures (
  id                 bigserial PRIMARY KEY,
  numero             text NOT NULL UNIQUE,
  type               text NOT NULL CHECK (type IN ('proforma', 'facture')),
  statut             text NOT NULL DEFAULT 'emise' CHECK (statut IN ('emise', 'acceptee', 'refusee', 'convertie', 'payee', 'annulee')),
  client_nom         text NOT NULL,
  client_entreprise  text,
  client_adresse     text,
  client_telephone   text,
  client_email       text,
  client_nif         text,
  utilisateur_id     bigint REFERENCES utilisateurs(id) ON DELETE SET NULL,
  reservation_id     bigint REFERENCES reservations(id) ON DELETE SET NULL,
  demande_id         bigint REFERENCES demandes(id) ON DELETE SET NULL,
  proforma_id        bigint REFERENCES factures(id),
  objet              text,
  date_emission      date NOT NULL DEFAULT current_date,
  date_echeance      date,
  lignes             jsonb NOT NULL,
  remise             bigint NOT NULL DEFAULT 0 CHECK (remise >= 0),
  tva_pct            numeric(5, 2) NOT NULL DEFAULT 0 CHECK (tva_pct >= 0 AND tva_pct <= 100),
  total_ht           bigint NOT NULL,
  montant_tva        bigint NOT NULL,
  total_ttc          bigint NOT NULL CHECK (total_ttc >= 0),
  montant_paye       bigint NOT NULL DEFAULT 0 CHECK (montant_paye >= 0),
  paiements          jsonb NOT NULL DEFAULT '[]',
  conditions         text,
  notes              text,
  jeton              text NOT NULL UNIQUE,
  reponse_nom        text,
  reponse_at         timestamptz,
  reponse_ip         text,
  consultee_at       timestamptz,
  motif_annulation   text,
  cree_par           bigint REFERENCES utilisateurs(id) ON DELETE SET NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX factures_type_date ON factures (type, created_at DESC);
CREATE UNIQUE INDEX factures_une_par_proforma ON factures (proforma_id) WHERE proforma_id IS NOT NULL AND statut <> 'annulee';

CREATE TABLE protocoles (
  id                       bigserial PRIMARY KEY,
  numero                   text NOT NULL UNIQUE,
  modele                   text NOT NULL CHECK (modele IN ('entreprise', 'apporteur', 'proprietaire')),
  statut                   text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'envoye', 'accepte', 'refuse', 'annule')),
  partenaire_raison_sociale text NOT NULL,
  partenaire_representant  text NOT NULL,
  partenaire_fonction      text,
  partenaire_adresse       text,
  partenaire_telephone     text,
  partenaire_email         text,
  partenaire_rccm          text,
  partenaire_nif           text,
  objet                    text NOT NULL,
  contenu                  text NOT NULL,
  conditions               jsonb NOT NULL DEFAULT '{}',
  demande_id               bigint REFERENCES demandes(id) ON DELETE SET NULL,
  jeton                    text NOT NULL UNIQUE,
  envoye_at                timestamptz,
  consulte_at              timestamptz,
  reponse_nom              text,
  reponse_fonction         text,
  reponse_commentaire      text,
  reponse_at               timestamptz,
  reponse_ip               text,
  cree_par                 bigint REFERENCES utilisateurs(id) ON DELETE SET NULL,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now()
);
