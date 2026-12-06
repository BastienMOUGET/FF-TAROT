-- =====================================================
-- 016 — Détail d'une donne saisie au téléphone
-- =====================================================
-- Au téléphone, une donne se saisit comme elle se joue (preneur, contrat,
-- bouts, points, annonces) et le résultat se calcule. Le détail est gardé
-- avec la donne pour la rouvrir telle quelle en cas de correction, sur ce
-- téléphone ou un autre. Texte JSON, NULL pour une donne saisie au PC ou
-- en résultat seul ; effacé si l'organisateur modifie la donne au PC.
ALTER TABLE hand_results ADD COLUMN IF NOT EXISTS detail TEXT NULL;
