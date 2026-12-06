-- =====================================================
-- 013 — Option « Calcul des PCN » et club utilisateur
-- =====================================================
-- Le logiciel s'adresse à des clubs qui ne sont pas forcément affiliés à
-- la FFT : le calcul des PCN (et la grille PP) devient une option de
-- l'Administration, désactivée par défaut. Une installation qui a déjà des
-- tournois avec un indice PCN la garde activée : rien ne change pour elle.
-- Paramètre global `pcn_enabled` ('1' / '0'), table `parameters`.
-- La clé unique contient tournament_id (NULL ici) : INSERT IGNORE ne
-- dédoublonne pas sur NULL, d'où le WHERE NOT EXISTS (comme en 007).
INSERT INTO parameters (scope, tournament_id, param_key, param_value)
  SELECT 'global', NULL, 'pcn_enabled',
         CASE WHEN EXISTS (SELECT 1 FROM sub_tournaments WHERE indice_pcn > 0) THEN '1' ELSE '0' END
  FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM parameters WHERE scope = 'global' AND param_key = 'pcn_enabled');

-- Un seul club utilisateur : le « club par défaut » (default_club_id, 007)
-- devient le club de l'installation, attribué d'office à chaque nouveau
-- Challenge ou tournoi. S'il n'était pas réglé, on reprend le club qui
-- organise le plus de tournois déjà en base. Aucune donnée n'est modifiée.
INSERT INTO parameters (scope, tournament_id, param_key, param_value)
  SELECT 'global', NULL, 'default_club_id', CAST(t.club_id AS CHAR)
  FROM tournaments t
  WHERE t.club_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM parameters WHERE scope = 'global' AND param_key = 'default_club_id')
  GROUP BY t.club_id
  ORDER BY COUNT(*) DESC, t.club_id ASC
  LIMIT 1;
