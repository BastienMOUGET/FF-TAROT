import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  ChallengeRanking, Club, DonneSet, Hand, MovementPattern, Pair,
  Penalty, PenaltyType, Player, PlayerImportResult, PlayerImportRow, PpEntry,
  RankingDetail, RankingEntry, RankingImportResult, RankingImportRow, Round, RoundRanking, RouteSheet, Seat, Settings, Soiree, SubTournament, TableEntry, TableEntryHand, TableResult, Team,
  Tournament, User, Squad, SquadRankingEntry, TournamentKind,
} from './api.types';

export interface PlayerAnomaly {
  id: number;
  name: string;
  firstname: string;
  licence: string | null;
  inscriptions: number;
  is_relais: boolean;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  /* ----- Paramètres globaux ----- */
  settings = (): Observable<Settings> =>
    this.http.get<Settings>(`${this.base}/settings`);
  updateSettings = (patch: Settings): Observable<Settings> =>
    this.http.put<Settings>(`${this.base}/settings`, patch);

  /* ----- Clubs (admin) ----- */
  clubs = (): Observable<Club[]> =>
    this.http.get<Club[]>(`${this.base}/clubs`);
  club = (id: number): Observable<Club> =>
    this.http.get<Club>(`${this.base}/clubs/${id}`);
  setClubLogo = (id: number, logo: string | null): Observable<Club> =>
    this.http.put<Club>(`${this.base}/clubs/${id}/logo`, { logo });
  // Changement de « Notre club » : Challenges et tournois (et au choix les
  // joueurs) de l'ancien club rattachés au nouveau.
  reassignClub = (from: number, to: number, what: { tournaments: boolean; players: boolean }): Observable<{ tournaments: number; players: number }> =>
    this.http.post<{ tournaments: number; players: number }>(`${this.base}/clubs/${from}/reassign`, { to, ...what });
  createClub = (data: Partial<Club>): Observable<Club> =>
    this.http.post<Club>(`${this.base}/clubs`, data);
  updateClub = (id: number, data: Partial<Club>): Observable<Club> =>
    this.http.put<Club>(`${this.base}/clubs/${id}`, data);
  deleteClub = (id: number): Observable<void> =>
    this.http.delete<void>(`${this.base}/clubs/${id}`);

  /* ----- Joueurs ----- */
  players = (q?: {
    search?: string;
    club_id?: number;
    club_member?: boolean;
    // Saison d'adhésion (année de début) ; absente = saison en cours.
    season?: number;
  }): Observable<Player[]> => {
    const params: Record<string, string> = {};
    if (q?.search) params['search'] = q.search;
    if (q?.club_id) params['club_id'] = String(q.club_id);
    if (q?.club_member) params['club_member'] = '1';
    if (q?.club_member && q?.season) params['season'] = String(q.season);
    return this.http.get<Player[]>(`${this.base}/players`, { params });
  };
  player = (id: number): Observable<Player> =>
    this.http.get<Player>(`${this.base}/players/${id}`);
  createPlayer = (data: Partial<Player>): Observable<Player> =>
    this.http.post<Player>(`${this.base}/players`, data);
  updatePlayer = (id: number, data: Partial<Player>): Observable<Player> =>
    this.http.put<Player>(`${this.base}/players/${id}`, data);
  // force = true supprime aussi les engagements du joueur (inscriptions,
  // placements, pénalités). Le back le refuse si un tournoi concerné a
  // démarré : on ne réécrit pas des résultats.
  deletePlayer = (id: number, force = false): Observable<void> =>
    this.http.delete<void>(`${this.base}/players/${id}`, {
      params: force ? { force: '1' } : {},
    });
  importPlayers = (players: PlayerImportRow[]): Observable<PlayerImportResult> =>
    this.http.post<PlayerImportResult>(`${this.base}/players/import`, { players });

  /* ----- Tournois ----- */
  // `kind` : 'challenge' (menu Challenges), 'single' (Tournois simples) ou
  // 'team' (Tournois par équipes). Sans filtre : tous.
  tournaments = (kind?: TournamentKind): Observable<Tournament[]> =>
    this.http.get<Tournament[]>(`${this.base}/tournaments`, kind ? { params: { kind } } : {});
  tournament = (id: number): Observable<Tournament> =>
    this.http.get<Tournament>(`${this.base}/tournaments/${id}`);
  createTournament = (data: Partial<Tournament>): Observable<Tournament> =>
    this.http.post<Tournament>(`${this.base}/tournaments`, data);
  updateTournament = (id: number, data: Partial<Tournament>): Observable<Tournament> =>
    this.http.put<Tournament>(`${this.base}/tournaments/${id}`, data);
  deleteTournament = (id: number): Observable<void> =>
    this.http.delete<void>(`${this.base}/tournaments/${id}`);
  // Clôture d'un Challenge terminé (double confirmation à l'écran) et
  // réouverture (migration 014).
  closeTournament = (id: number): Observable<Tournament> =>
    this.http.post<Tournament>(`${this.base}/tournaments/${id}/close`, {});
  reopenTournament = (id: number): Observable<Tournament> =>
    this.http.post<Tournament>(`${this.base}/tournaments/${id}/reopen`, {});

  /* ----- Équipes des tournois par équipes (migration 012) ----- */
  squads = (subTournamentId: number): Observable<Squad[]> =>
    this.http.get<Squad[]>(`${this.base}/sub-tournaments/${subTournamentId}/squads`);
  createSquad = (subTournamentId: number, players: number[], name?: string): Observable<Squad> =>
    this.http.post<Squad>(`${this.base}/sub-tournaments/${subTournamentId}/squads`, { players, ...(name ? { name } : {}) });
  deleteSquad = (id: number): Observable<void> =>
    this.http.delete<void>(`${this.base}/squads/${id}`);
  squadRanking = (subTournamentId: number): Observable<SquadRankingEntry[]> =>
    this.http.get<SquadRankingEntry[]>(`${this.base}/sub-tournaments/${subTournamentId}/squad-ranking`);
  challengeRanking = (tournamentId: number): Observable<ChallengeRanking> =>
    this.http.get<ChallengeRanking>(
      `${this.base}/tournaments/${tournamentId}/challenge-ranking`
    );

  /* ----- Sub-tournois ----- */
  subTournaments = (tournamentId: number): Observable<SubTournament[]> =>
    this.http.get<SubTournament[]>(
      `${this.base}/tournaments/${tournamentId}/sub-tournaments`
    );
  subTournament = (id: number): Observable<SubTournament> =>
    this.http.get<SubTournament>(`${this.base}/sub-tournaments/${id}`);
  updateSubTournament = (
    id: number,
    data: Partial<SubTournament>
  ): Observable<SubTournament> =>
    this.http.put<SubTournament>(`${this.base}/sub-tournaments/${id}`, data);
  deleteSubTournament = (id: number): Observable<void> =>
    this.http.delete<void>(`${this.base}/sub-tournaments/${id}`);
  importRanking = (
    tournamentId: number,
    label: string,
    rows: RankingImportRow[]
  ): Observable<RankingImportResult> =>
    this.http.post<RankingImportResult>(
      `${this.base}/tournaments/${tournamentId}/import-ranking`,
      { label, rows }
    );
  createSubTournament = (
    tournamentId: number,
    data: Partial<SubTournament>
  ): Observable<SubTournament> =>
    this.http.post<SubTournament>(
      `${this.base}/tournaments/${tournamentId}/sub-tournaments`,
      data
    );

  /* ----- Équipes ----- */
  teams = (subTournamentId: number): Observable<Team[]> =>
    this.http.get<Team[]>(
      `${this.base}/sub-tournaments/${subTournamentId}/teams`
    );
  createTeam = (
    subTournamentId: number,
    players: {
      player_id: number;
      pair: Pair;
      seat?: Seat;
      // Consigne de position du tirage (team_players.orientation) : les
      // manches formées par niveau la respectent. Absente = aléatoire.
      orientation?: Seat | 'not_north';
    }[]
  ): Observable<Team> =>
    this.http.post<Team>(
      `${this.base}/sub-tournaments/${subTournamentId}/teams`,
      { players }
    );
  deleteTeam = (id: number): Observable<void> =>
    this.http.delete<void>(`${this.base}/teams/${id}`);

  /* ----- Rounds ----- */
  rounds = (subTournamentId: number): Observable<Round[]> =>
    this.http.get<Round[]>(
      `${this.base}/sub-tournaments/${subTournamentId}/rounds`
    );
  round = (id: number): Observable<Round> =>
    this.http.get<Round>(`${this.base}/rounds/${id}`);
  createRound = (subTournamentId: number, coef?: number): Observable<Round> =>
    this.http.post<Round>(
      `${this.base}/sub-tournaments/${subTournamentId}/rounds`,
      coef !== undefined ? { coef } : {}
    );
  generatePlacement = (roundId: number): Observable<Round> =>
    this.http.post<Round>(`${this.base}/rounds/${roundId}/generate`, {});
  deleteRound = (id: number): Observable<void> =>
    this.http.delete<void>(`${this.base}/rounds/${id}`);

  /* ----- Scoring ----- */
  tableResults = (roundId: number): Observable<TableResult[]> =>
    this.http.get<TableResult[]>(
      `${this.base}/rounds/${roundId}/table-results`
    );
  tableResult = (roundId: number, tableNumber: number): Observable<TableResult> =>
    this.http.get<TableResult>(
      `${this.base}/rounds/${roundId}/tables/${tableNumber}`
    );
  addHand = (
    roundId: number,
    tableNumber: number,
    hand: Partial<Hand>
  ): Observable<Hand> =>
    this.http.post<Hand>(
      `${this.base}/rounds/${roundId}/tables/${tableNumber}/hands`,
      hand
    );
  updateHand = (id: number, hand: Partial<Hand>): Observable<Hand> =>
    this.http.put<Hand>(`${this.base}/hands/${id}`, hand);
  deleteHand = (id: number): Observable<void> =>
    this.http.delete<void>(`${this.base}/hands/${id}`);
  validateTable = (roundId: number, tableNumber: number): Observable<TableResult> =>
    this.http.post<TableResult>(
      `${this.base}/rounds/${roundId}/tables/${tableNumber}/validate`,
      {}
    );
  // Saisie sur téléphone (migration 015) : codes des QR codes, renvoi d'un
  // résultat proposé à la table, et appels du téléphone (sans compte).
  tableLinks = (roundId: number): Observable<{ table_number: number; token: string }[]> =>
    this.http.get<{ table_number: number; token: string }[]>(`${this.base}/rounds/${roundId}/table-links`);
  reopenTableEntry = (roundId: number, tableNumber: number): Observable<TableResult> =>
    this.http.post<TableResult>(`${this.base}/rounds/${roundId}/tables/${tableNumber}/reopen-entry`, {});
  tableEntry = (roundId: number, table: number, token: string): Observable<TableEntry> =>
    this.http.get<TableEntry>(`${this.base}/table-entry/${roundId}/${table}/${token}`);
  // `base` : version de la table dont part le téléphone (409 si elle a changé).
  saveTableEntry = (roundId: number, table: number, token: string, hands: TableEntryHand[], base?: string): Observable<TableEntry> =>
    this.http.put<TableEntry>(`${this.base}/table-entry/${roundId}/${table}/${token}/hands`, base === undefined ? { hands } : { hands, base });
  submitTableEntry = (roundId: number, table: number, token: string): Observable<TableEntry> =>
    this.http.post<TableEntry>(`${this.base}/table-entry/${roundId}/${table}/${token}/submit`, {});
  // « Mes résultats » (QR code de l'affichette) : soirée en cours, sans compte.
  soiree = (): Observable<Soiree> => this.http.get<Soiree>(`${this.base}/resultats/soiree`);
  unvalidateTable = (roundId: number, tableNumber: number): Observable<TableResult> =>
    this.http.post<TableResult>(
      `${this.base}/rounds/${roundId}/tables/${tableNumber}/unvalidate`,
      {}
    );
  setCodifs = (
    roundId: number,
    tableNumber: number,
    codifs: { codif_n?: string | null; codif_s?: string | null;
              codif_e?: string | null; codif_o?: string | null }
  ): Observable<TableResult> =>
    this.http.put<TableResult>(
      `${this.base}/rounds/${roundId}/tables/${tableNumber}/codifs`,
      codifs
    );

  /* ----- Classement ----- */
  // `throughRound` : classement arrêté après cette manche (cumul des tables
  // validées des manches 1..N). Sans lui, le classement général du tournoi.
  ranking = (
    subTournamentId: number,
    throughRound?: number
  ): Observable<RankingEntry[]> =>
    this.http.get<RankingEntry[]>(
      `${this.base}/sub-tournaments/${subTournamentId}/ranking`,
      throughRound ? { params: { through_round: String(throughRound) } } : {}
    );
  roundRanking = (roundId: number): Observable<RoundRanking> =>
    this.http.get<RoundRanking>(`${this.base}/rounds/${roundId}/ranking`);
  rankingDetail = (
    subTournamentId: number,
    throughRound?: number
  ): Observable<RankingDetail> =>
    this.http.get<RankingDetail>(
      `${this.base}/sub-tournaments/${subTournamentId}/ranking-detail`,
      throughRound ? { params: { through_round: String(throughRound) } } : {}
    );
  // Remplace un joueur par un autre dans tout le tournoi (pointage,
  // placements, classements) — erreur de pointage des présents.
  substitutePlayer = (
    subTournamentId: number,
    fromPlayerId: number,
    toPlayerId: number
  ): Observable<{ from: string; to: string; seats_changed: number }> =>
    this.http.post<{ from: string; to: string; seats_changed: number }>(
      `${this.base}/sub-tournaments/${subTournamentId}/substitute`,
      { from_player_id: fromPlayerId, to_player_id: toPlayerId }
    );
  recomputeRanking = (subTournamentId: number): Observable<RankingEntry[]> =>
    this.http.post<RankingEntry[]>(
      `${this.base}/sub-tournaments/${subTournamentId}/ranking/recompute`,
      {}
    );

  /* ----- Pénalités (types : admin) ----- */
  penaltyTypes = (): Observable<PenaltyType[]> =>
    this.http.get<PenaltyType[]>(`${this.base}/penalty-types`);
  createPenaltyType = (data: Partial<PenaltyType>): Observable<PenaltyType> =>
    this.http.post<PenaltyType>(`${this.base}/penalty-types`, data);
  updatePenaltyType = (id: number, data: Partial<PenaltyType>): Observable<PenaltyType> =>
    this.http.put<PenaltyType>(`${this.base}/penalty-types/${id}`, data);
  deletePenaltyType = (id: number): Observable<void> =>
    this.http.delete<void>(`${this.base}/penalty-types/${id}`);

  /* ----- Pénalités (instances) ----- */
  penalties = (tournamentId: number): Observable<Penalty[]> =>
    this.http.get<Penalty[]>(
      `${this.base}/tournaments/${tournamentId}/penalties`
    );
  createPenalty = (tournamentId: number, data: Partial<Penalty>): Observable<Penalty> =>
    this.http.post<Penalty>(
      `${this.base}/tournaments/${tournamentId}/penalties`,
      data
    );
  deletePenalty = (id: number): Observable<void> =>
    this.http.delete<void>(`${this.base}/penalties/${id}`);

  /* ----- Mouvements / PP ----- */
  movementPatterns = (): Observable<MovementPattern[]> =>
    this.http.get<MovementPattern[]>(`${this.base}/movement-patterns`);
  ppGrid = (subTournamentId: number): Observable<PpEntry[]> =>
    this.http.get<PpEntry[]>(
      `${this.base}/sub-tournaments/${subTournamentId}/pp-grid`
    );
  setPpGrid = (subTournamentId: number, entries: PpEntry[]): Observable<PpEntry[]> =>
    this.http.put<PpEntry[]>(
      `${this.base}/sub-tournaments/${subTournamentId}/pp-grid`,
      { entries }
    );

  /* ----- Donnes ----- */
  donneSets = (): Observable<DonneSet[]> =>
    this.http.get<DonneSet[]>(`${this.base}/donne-sets`);
  createDonneSet = (name: string, nbDonne: number): Observable<DonneSet> =>
    this.http.post<DonneSet>(`${this.base}/donne-sets`, {
      name,
      nb_donne: nbDonne,
    });
  donneSet = (id: number, donneNumber: number): Observable<unknown> =>
    this.http.get(`${this.base}/donne-sets/${id}/donnes/${donneNumber}`);

  /* ----- Users (admin) ----- */
  users = (): Observable<User[]> =>
    this.http.get<User[]>(`${this.base}/users`);
  createUser = (data: {
    username: string;
    password: string;
    role: string;
    full_name?: string;
    email?: string;
  }): Observable<User> => this.http.post<User>(`${this.base}/users`, data);
  changeUserPassword = (id: number, new_password: string): Observable<void> =>
    this.http.put<void>(`${this.base}/users/${id}/password`, { new_password });
  deleteUser = (id: number): Observable<void> =>
    this.http.delete<void>(`${this.base}/users/${id}`);

  /* ----- Feuille de route ----- */
  routeSheet = (subTournamentId: number): Observable<RouteSheet> =>
    this.http.get<RouteSheet>(
      `${this.base}/sub-tournaments/${subTournamentId}/route-sheet`
    );

  /* ----- Export PCN ----- */
  exportPcn = (subTournamentId: number): Observable<Blob> =>
    this.http.get(
      `${this.base}/sub-tournaments/${subTournamentId}/export-pcn.csv`,
      { responseType: 'blob' }
    );

  // Retire un joueur du placement : un Relais reprend sa place.
  removePlacedPlayer = (
    subTournamentId: number,
    playerId: number
  ): Observable<{ removed: boolean; player: string; rounds: number }> =>
    this.http.delete<{ removed: boolean; player: string; rounds: number }>(
      `${this.base}/sub-tournaments/${subTournamentId}/players/${playerId}`
    );

  playerDuplicates = (): Observable<PlayerAnomaly[]> =>
    this.http.get<PlayerAnomaly[]>(`${this.base}/players/duplicates`);

  repairRelais = (): Observable<{ repaired: { id: number; was: string; now: string }[] }> =>
    this.http.post<{ repaired: { id: number; was: string; now: string }[] }>(
      `${this.base}/players/repair-relais`,
      {}
    );

  /* ----- Sauvegarde / restauration (administrateur) ----- */
  // Le serveur renvoie le mysqldump complet ; on le laisse en Blob pour
  // l'enregistrer tel quel, sans que le navigateur tente de l'interpréter.
  backupDump = (): Observable<HttpResponse<Blob>> =>
    this.http.get(`${this.base}/backup`, {
      responseType: 'blob',
      observe: 'response',
    });

  restoreDump = (sql: string): Observable<{ restored: boolean }> =>
    this.http.post<{ restored: boolean }>(`${this.base}/restore`, sql, {
      headers: { 'Content-Type': 'text/plain' },
    });
}
