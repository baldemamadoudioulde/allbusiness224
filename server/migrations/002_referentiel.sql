-- Référentiel de départ : catégories de véhicules et agence principale (Lambanyi, Conakry).
-- Les autres agences et la flotte se gèrent dans l'administration.
INSERT INTO categories (id, nom, description, age_minimum, permis_annees, ordre) VALUES
  ('economique', 'Citadine économique', 'Compacte et sobre, idéale pour circuler dans Conakry.', 21, 2, 1),
  ('berline', 'Berline', 'Confort et coffre généreux pour les déplacements professionnels.', 21, 2, 2),
  ('suv', 'SUV', 'Garde au sol élevée et habitacle spacieux, à l’aise sur toutes les routes.', 23, 2, 3),
  ('pick-up', 'Pick-up 4x4', 'Robuste et polyvalent : chantiers, mines, pistes de l’intérieur.', 23, 3, 4),
  ('4x4', '4x4 tout-terrain', 'Land Cruiser et équivalents pour les longs trajets et les missions.', 25, 3, 5),
  ('minibus', 'Minibus et transport de groupe', 'De 14 à 30 places, avec chauffeur, pour les délégations et les événements.', 25, 5, 6),
  ('prestige', 'Prestige', 'Véhicules haut de gamme pour les mariages, cérémonies et accueils VIP.', 25, 5, 7);

INSERT INTO agences (id, nom, ville, adresse, telephone, horaires, aeroport, ordre) VALUES
  ('lambanyi', 'Conakry – Lambanyi (siège)', 'Conakry', 'Lambanyi, commune de Ratoma, Conakry', '+224 622 08 73 73', 'Lun.–sam. 8 h – 19 h · dim. 9 h – 13 h', false, 1);
