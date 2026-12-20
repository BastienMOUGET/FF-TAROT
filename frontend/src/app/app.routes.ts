import { Routes } from '@angular/router';

import { authGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    // Saisie d'une table sur téléphone (QR code de la feuille de marque) :
    // sans compte, hors du bandeau de l'application.
    path: 't/:roundId/:table/:token',
    loadComponent: () =>
      import('./pages/table-entry/table-entry.page').then((m) => m.TableEntryPage),
  },
  {
    // Test du réseau depuis un téléphone (QR code « Test »), sans compte.
    path: 'test-telephone',
    loadComponent: () =>
      import('./pages/phone-test/phone-test.page').then((m) => m.PhoneTestPage),
  },
  {
    // « Mes résultats » d'un joueur sur son téléphone (QR code de
    // l'affichette), sans compte, en lecture seule.
    path: 'resultats',
    loadComponent: () =>
      import('./pages/my-results/my-results.page').then((m) => m.MyResultsPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/main-layout').then((m) => m.MainLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'tournaments' },
      {
        path: 'tournaments',
        loadComponent: () =>
          import('./pages/tournaments-list/tournaments-list.page').then(
            (m) => m.TournamentsListPage
          ),
      },
      {
        path: 'simples',
        data: { kind: 'single' },
        loadComponent: () =>
          import('./pages/events/events-list.page').then((m) => m.EventsListPage),
      },
      {
        path: 'equipes',
        data: { kind: 'team' },
        loadComponent: () =>
          import('./pages/events/events-list.page').then((m) => m.EventsListPage),
      },
      {
        path: 'sub-tournaments/:id/squads',
        loadComponent: () =>
          import('./pages/squads/squads.page').then((m) => m.SquadsPage),
      },
      {
        path: 'tournaments/:id',
        loadComponent: () =>
          import('./pages/tournament-detail/tournament-detail.page').then(
            (m) => m.TournamentDetailPage
          ),
      },
      {
        path: 'sub-tournaments/:id',
        loadComponent: () =>
          import('./pages/sub-tournament-detail/sub-tournament-detail.page').then(
            (m) => m.SubTournamentDetailPage
          ),
      },
      {
        path: 'sub-tournaments/:id/score-sheets',
        loadComponent: () =>
          import('./pages/score-sheets/score-sheets.page').then(
            (m) => m.ScoreSheetsPage
          ),
      },
      {
        path: 'rounds/:id/ranking',
        loadComponent: () =>
          import('./pages/round-ranking/round-ranking.page').then(
            (m) => m.RoundRankingPage
          ),
      },
      {
        path: 'sub-tournaments/:id/teams',
        loadComponent: () =>
          import('./pages/teams/teams.page').then((m) => m.TeamsPage),
      },
      {
        path: 'rounds/:id',
        loadComponent: () =>
          import('./pages/round-detail/round-detail.page').then(
            (m) => m.RoundDetailPage
          ),
      },
      {
        path: 'rounds/:id/tables/:tableNumber',
        loadComponent: () =>
          import('./pages/scoring/scoring.page').then(
            (m) => m.ScoringPage
          ),
      },
      {
        path: 'sub-tournaments/:id/ranking',
        loadComponent: () =>
          import('./pages/ranking/ranking.page').then(
            (m) => m.RankingPage
          ),
      },
      {
        path: 'sub-tournaments/:id/pp-grid',
        loadComponent: () =>
          import('./pages/pp-grid/pp-grid.page').then((m) => m.PpGridPage),
      },
      {
        path: 'sub-tournaments/:id/route-sheet',
        loadComponent: () =>
          import('./pages/route-sheet/route-sheet.page').then(
            (m) => m.RouteSheetPage
          ),
      },
      {
        // Affichette Wi-Fi de la salle (saisie sur téléphone).
        path: 'affichette-wifi',
        loadComponent: () =>
          import('./pages/wifi-poster/wifi-poster.page').then((m) => m.WifiPosterPage),
      },
      {
        path: 'aide',
        loadComponent: () =>
          import('./pages/help/help.page').then((m) => m.HelpPage),
      },
      {
        // Accessible à tout compte connecté, mais en lecture seule hors
        // administrateur : masquer l'écran entier privait les utilisateurs de
        // la simple consultation des joueurs, des clubs et des paramètres, et
        // rendait invisible le grisé promis sur Sauvegarder/Restaurer
        // (retour terrain n°17). Le serveur, lui, refuse toujours les
        // écritures à un non-admin — l'écran ne fait que le dire avant le clic.
        path: 'admin',
        loadComponent: () =>
          import('./pages/admin/admin.page').then((m) => m.AdminPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
