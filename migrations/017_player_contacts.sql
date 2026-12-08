-- =====================================================
-- 017 — Coordonnées des joueurs (option)
-- =====================================================
-- Demande du club (2026-12-08) : garder, pour la gestion du club, l'e-mail
-- et le téléphone (portable, fixe) d'un joueur. Champs facultatifs, saisis
-- seulement si l'option « Coordonnées des joueurs » est activée dans
-- Administration › Paramètres ; renvoyés par l'API aux seuls
-- administrateurs. NULL = non renseigné.
ALTER TABLE players ADD COLUMN IF NOT EXISTS email VARCHAR(190) NULL;
ALTER TABLE players ADD COLUMN IF NOT EXISTS phone_mobile VARCHAR(30) NULL;
ALTER TABLE players ADD COLUMN IF NOT EXISTS phone_landline VARCHAR(30) NULL;
