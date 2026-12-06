-- =====================================================
-- 015 — Saisie des résultats d'une table depuis un téléphone
-- =====================================================
-- La table saisit ses donnes sur un téléphone (QR code de la feuille de
-- marque), puis valide son résultat : il est alors « proposé » et attend
-- la confirmation de l'organisateur au PC, qui seule l'enregistre
-- (validated, déjà existant, seul pris en compte par les classements).
-- submitted_at = date de la proposition par la table ; NULL = pas encore
-- proposée (ou renvoyée à la table pour correction).
ALTER TABLE table_results ADD COLUMN IF NOT EXISTS submitted_at DATETIME NULL;
