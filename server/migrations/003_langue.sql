-- Langue du client (site français ou anglais) : les SMS qui lui sont destinés sont écrits dans cette langue.
ALTER TABLE utilisateurs ADD COLUMN langue text NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'en'));
