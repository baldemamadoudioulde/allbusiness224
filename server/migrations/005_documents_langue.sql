-- Langue des documents (factures, protocoles) : celle du destinataire. Le lien public ouvre la page dans cette langue.
ALTER TABLE factures ADD COLUMN langue text NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'en'));
ALTER TABLE protocoles ADD COLUMN langue text NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'en'));
