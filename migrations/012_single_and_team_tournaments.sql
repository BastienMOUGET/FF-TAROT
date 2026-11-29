-- ============================================================================
-- 012 — Tournois simples et tournois par équipes
-- ============================================================================
-- Le menu propose désormais trois entrées : « Challenges » (inchangé),
-- « Tournois simples » (une soirée unique, hors Challenge) et « Tournois par
-- équipes » (joueurs associés par 2 ou par 4, classement des équipes).
--
-- tournaments.kind : nature du tournoi. Toutes les lignes existantes
-- prennent la valeur par défaut 'challenge' : les Challenges du club ne
-- changent pas. Un tournoi 'single' ou 'team' contient une seule soirée
-- (sub_tournaments) et ne compte dans aucun Challenge.
--
-- sub_tournaments.team_size : 2 ou 4 pour une soirée par équipes (taille
-- fixée pour tout le tournoi), NULL pour une soirée individuelle.
--
-- squads / squad_players : les équipes constituées par les joueurs eux-mêmes.
-- (La table « teams » existante désigne les tables du tirage de la manche 1 ;
-- elle n'est pas réutilisée pour ne rien changer à son sens.)
--
-- Rejouable et non destructive : ADD COLUMN IF NOT EXISTS,
-- CREATE TABLE IF NOT EXISTS, aucune donnée existante modifiée.
-- ============================================================================

ALTER TABLE tournaments
  ADD COLUMN IF NOT EXISTS kind ENUM('challenge','single','team') NOT NULL DEFAULT 'challenge';

ALTER TABLE sub_tournaments
  ADD COLUMN IF NOT EXISTS team_size TINYINT NULL;

CREATE TABLE IF NOT EXISTS squads (
  id                  INT AUTO_INCREMENT PRIMARY KEY,
  sub_tournament_id   INT NOT NULL,
  squad_number        INT NOT NULL,
  name                VARCHAR(100) NULL,
  created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_squads_subt
    FOREIGN KEY (sub_tournament_id) REFERENCES sub_tournaments(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  UNIQUE KEY uniq_squad_number (sub_tournament_id, squad_number)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS squad_players (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  squad_id    INT NOT NULL,
  player_id   INT NOT NULL,
  CONSTRAINT fk_sqp_squad
    FOREIGN KEY (squad_id) REFERENCES squads(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_sqp_player
    FOREIGN KEY (player_id) REFERENCES players(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  UNIQUE KEY uniq_squad_player (squad_id, player_id)
) ENGINE=InnoDB;
