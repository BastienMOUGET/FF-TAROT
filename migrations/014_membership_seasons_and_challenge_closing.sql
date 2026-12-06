-- =====================================================
-- 014 — Adhésions par saison, clôture d'un Challenge
-- =====================================================
-- Un joueur adhère au club pour une saison (cotisation annuelle). La case
-- « adhérent » (players.club_member) ne disait pas pour quelle année : les
-- adhésions sont désormais enregistrées par saison, avec leur historique.
-- Une saison est désignée par son année de début : avec un début en
-- septembre, la saison 2026 va de septembre 2026 à août 2027.
CREATE TABLE IF NOT EXISTS player_memberships (
  player_id    INT       NOT NULL,
  season_year  SMALLINT  NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (player_id, season_year),
  CONSTRAINT fk_membership_player
    FOREIGN KEY (player_id) REFERENCES players(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Mois de début de la saison d'adhésion (1 = janvier … 12 = décembre),
-- réglable dans Administration › Paramètres. Septembre par défaut.
-- WHERE NOT EXISTS : la clé unique contient tournament_id (NULL), comme en 007.
INSERT INTO parameters (scope, tournament_id, param_key, param_value)
  SELECT 'global', NULL, 'season_start_month', '9' FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM parameters WHERE scope = 'global' AND param_key = 'season_start_month');

-- Les adhérents actuels deviennent adhérents de la saison en cours.
-- INSERT IGNORE : la clé primaire (joueur, saison) rend l'instruction
-- rejouable. players.club_member n'est ni modifié ni supprimé.
INSERT IGNORE INTO player_memberships (player_id, season_year)
  SELECT p.id,
         IF(MONTH(CURDATE()) >= CAST(sm.param_value AS UNSIGNED), YEAR(CURDATE()), YEAR(CURDATE()) - 1)
  FROM players p
  JOIN parameters sm ON sm.scope = 'global' AND sm.param_key = 'season_start_month'
  WHERE p.club_member = TRUE AND p.is_relais = FALSE;

-- Clôture d'un Challenge (statut 'closed', déjà prévu par le schéma) : date
-- de clôture, affichée sur le Challenge et son classement.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS closed_at DATETIME NULL;
