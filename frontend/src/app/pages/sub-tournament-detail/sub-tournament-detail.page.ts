import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { PlacementMode, Round, SubTournament, TableResult } from '../../core/api.types';
import { RelaisReplace } from '../../shared/relais-replace';
import { AppSettings } from '../../core/app-settings.service';

// Page d'un tournoi hebdomadaire (sub_tournament). C'est l'écran de pilotage
// de la soirée : joueurs présents → mise en place → saisie par manche →
// classement de la manche → classement général.
@Component({
  selector: 'app-sub-tournament-detail-page',
  imports: [
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatFormFieldModule,
    MatSelectModule,
    RelaisReplace,
  ],
  template: `
    @if (sub(); as s) {
      @if (s.tournament_kind === 'single' || s.tournament_kind === 'team') {
        <a [routerLink]="[s.tournament_kind === 'team' ? '/equipes' : '/simples']" class="back">
          <mat-icon>arrow_back</mat-icon>
          {{ s.tournament_kind === 'team' ? 'Retour aux tournois par équipes' : 'Retour aux tournois simples' }}
        </a>
      } @else {
        <a [routerLink]="['/tournaments', s.tournament_id]" class="back">
          <mat-icon>arrow_back</mat-icon> Retour au challenge
          @if (s.tournament_name) {
            <span>{{ s.tournament_name }}</span>
          }
        </a>
      }
    }

    @if (loading()) {
      <mat-progress-spinner mode="indeterminate" diameter="40" />
    } @else if (sub(); as s) {
      <h1>
        Tournoi {{ s.label }}
        @if (settings.pcnEnabled() && +s.indice_pcn > 0) {
          <mat-chip class="ml">PCN {{ s.indice_pcn }}</mat-chip>
        }
        @if (isTeam(s)) {
          <mat-chip class="ml level-chip">Équipes de {{ s.team_size }}</mat-chip>
        } @else if (!s.imported && (s.placement_mode ?? 'movement') !== 'movement') {
          <mat-chip class="ml level-chip">{{ modeLabel(s) }}</mat-chip>
        }
      </h1>

      <!-- Par équipes : les tables sont tirées au sort à chaque manche, sous
           la contrainte des coéquipiers ; pas de mouvement ni de niveau. -->
      @if (!s.imported && !isTeam(s) && auth.isAdmin()) {
        <mat-card class="mode-card">
          <mat-card-content>
            <div class="mode-row">
              <div>
                <div class="mode-title">Formation des tables</div>
                <div class="mode-help">{{ modeHelp(s) }}</div>
              </div>
              <span class="spacer"></span>
              <mat-form-field appearance="outline" class="mode-select">
                <mat-select
                  [value]="s.placement_mode ?? 'movement'"
                  (selectionChange)="setPlacementMode(s, $event.value)"
                >
                  <mat-option value="movement">Mouvement standard</mat-option>
                  <mat-option value="level_last">Dernière manche par niveau</mat-option>
                  <mat-option value="level">Par niveau dès la manche 2</mat-option>
                </mat-select>
              </mat-form-field>
            </div>
          </mat-card-content>
        </mat-card>
      }

      @if (s.imported) {
        <mat-card class="steps">
          <mat-card-content>
            <p class="imported">
              Tournoi importé depuis un classement externe : pas de manches ni
              de saisie ici, seulement son classement, qui compte dans le
              Challenge.
            </p>
            <a mat-flat-button color="primary" [routerLink]="['/sub-tournaments', s.id, 'ranking']">
              <mat-icon>leaderboard</mat-icon> Voir le classement
            </a>
          </mat-card-content>
        </mat-card>
      } @else {
      <mat-card class="steps">
        <mat-card-content>
          @if (isTeam(s)) {
          <div class="step">
            <div class="step-num">1</div>
            <div class="step-body">
              <div class="step-title">Équipes</div>
              <div class="step-help">
                Former les équipes de {{ s.team_size }} joueurs qui se sont
                associés, puis tirer au sort toutes les manches : deux
                coéquipiers ne sont jamais à la même table. C'est aussi là
                qu'on remplace un joueur absent.
              </div>
            </div>
            <a mat-flat-button color="primary" [routerLink]="['/sub-tournaments', s.id, 'squads']">
              <mat-icon>groups</mat-icon> Équipes
            </a>
          </div>
          } @else {
          <div class="step">
            <div class="step-num">1</div>
            <div class="step-body">
              <div class="step-title">Joueurs présents</div>
              <div class="step-help">
                Pointer les joueurs, l'appli forme les tables de 4 (et de 3)
                et tire la mise en place de la manche 1. C'est aussi là qu'on
                remplace un joueur pointé par erreur, même en cours de soirée.
              </div>
            </div>
            <a mat-flat-button color="primary" [routerLink]="['/sub-tournaments', s.id, 'teams']">
              <mat-icon>how_to_reg</mat-icon> Joueurs
            </a>
          </div>
          }

          <div class="step">
            <div class="step-num">2</div>
            <div class="step-body">
              <div class="step-title">Impressions</div>
              <div class="step-help">
                Placement (une page) et feuilles de marque, deux par feuille A4.
                @if ((s.placement_mode ?? 'movement') !== 'movement') {
                  À réimprimer après chaque nouvelle manche : les tables
                  changent selon le classement.
                }
              </div>
            </div>
            <div class="step-actions">
              <a mat-stroked-button [routerLink]="['/sub-tournaments', s.id, 'route-sheet']">
                <mat-icon>print</mat-icon> Placement
              </a>
              <a mat-stroked-button [routerLink]="['/sub-tournaments', s.id, 'score-sheets']">
                <mat-icon>grid_on</mat-icon> Feuilles de marque
              </a>
            </div>
          </div>

          <div class="step">
            <div class="step-num">3</div>
            <div class="step-body">
              <div class="step-title">Manches</div>
              <div class="step-help">
                Saisir les scores de chaque table, puis consulter le classement
                de la manche.
              </div>
            </div>
            @if (auth.isAdmin()) {
              <div class="step-actions">
                @if (rounds().length > 0 && rounds().length < (s.rounds_planned ?? 0)) {
                  @if (nextIsByLevel(s)) {
                    <button mat-flat-button color="primary" (click)="generateNextLevel(s)" [disabled]="busy()">
                      <mat-icon>leaderboard</mat-icon>
                      Générer la manche {{ rounds().length + 1 }} par niveau
                    </button>
                  } @else {
                    <button mat-stroked-button color="primary" (click)="generateMissing(s)" [disabled]="busy()">
                      <mat-icon>playlist_add</mat-icon>
                      Générer les manches {{ rounds().length + 1 }} à {{ s.rounds_planned }}
                    </button>
                  }
                }
                @if (rounds().length === 0 || rounds().length >= (s.rounds_planned ?? 0)) {
                  <button mat-flat-button color="primary" (click)="newRound()" [disabled]="busy()">
                    <mat-icon>add</mat-icon>
                    {{ rounds().length === 0 ? 'Manche 1' : 'Manche ' + (rounds().length + 1) }}
                  </button>
                }
              </div>
            }
          </div>

          @if (rounds().length === 0) {
            <p class="empty">
              Pas encore de manche. Le tirage au sort des joueurs présents crée
              la manche 1 automatiquement.
            </p>
          } @else {
            <div class="rounds">
              @for (r of rounds(); track r.id) {
                <div class="round-row">
                  <div class="round-name">Manche {{ r.round_number }}</div>
                  <div class="round-progress">
                    @if (progress()[r.id]; as p) {
                      <mat-chip [class.done]="p.validated === p.tables && p.tables > 0">
                        {{ p.validated }}/{{ p.tables }} tables validées
                      </mat-chip>
                    }
                  </div>
                  <div class="round-actions">
                    <a mat-stroked-button [routerLink]="['/rounds', r.id]">
                      <mat-icon>table_restaurant</mat-icon> Tables &amp; saisie
                    </a>
                    <a mat-stroked-button [routerLink]="['/rounds', r.id, 'ranking']">
                      <mat-icon>format_list_numbered</mat-icon> Classement de la manche
                    </a>
                    <!-- Cumul des manches 1..N : ce qui sert à suivre le
                         tournoi et, en placement par niveau, à former les
                         tables de la manche suivante. -->
                    <!-- Manche 1 : le cumul est le classement de la manche,
                         inutile de le proposer deux fois. Dernière manche :
                         c'est le classement général du tournoi. -->
                    @if (r.round_number > 1) {
                      @if (isLastRound(r)) {
                        <a mat-stroked-button [routerLink]="['/sub-tournaments', s.id, 'ranking']">
                          <mat-icon>leaderboard</mat-icon> Classement général
                        </a>
                      } @else {
                        <a
                          mat-stroked-button
                          [routerLink]="['/sub-tournaments', s.id, 'ranking']"
                          [queryParams]="{ through: r.round_number }"
                        >
                          <mat-icon>leaderboard</mat-icon> Général après la manche {{ r.round_number }}
                        </a>
                      }
                    }
                    @if (auth.isAdmin()) {
                      <button
                        mat-icon-button
                        color="warn"
                        (click)="removeRound(s, r)"
                        [disabled]="busy()"
                        title="Supprimer cette manche"
                      >
                        <mat-icon>delete</mat-icon>
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          }

          <div class="step">
            <div class="step-num">4</div>
            <div class="step-body">
              <div class="step-title">Classement général du tournoi</div>
              <div class="step-help">
                @if (isTeam(s)) {
                  Classement des équipes (cumul de leurs joueurs) et classement
                  individuel, sur toutes les manches validées.
                } @else if (s.tournament_kind === 'single') {
                  Cumul de toutes les manches validées.
                } @else {
                  Cumul de toutes les manches validées. Il alimente le classement
                  du Challenge.
                }
              </div>
            </div>
            <div class="step-actions">
              <a mat-flat-button color="primary" [routerLink]="['/sub-tournaments', s.id, 'ranking']">
                <mat-icon>leaderboard</mat-icon> Classement général
              </a>
              @if (settings.pcnEnabled()) {
                <a mat-button [routerLink]="['/sub-tournaments', s.id, 'pp-grid']">
                  <mat-icon>military_tech</mat-icon> Grille PP
                </a>
              }
            </div>
          </div>
        </mat-card-content>
      </mat-card>
      <!-- Retardataire à la place d'un Relais, y compris après la fin de la
           soirée et l'enregistrement du classement. -->
      @if (auth.isAdmin() && rounds().length > 0 && !isTeam(s)) {
        <app-relais-replace class="relais-after-steps" [subTournamentId]="s.id" (changed)="loadRounds(s.id)" />
      }
      }
    }
  `,
  styles: `
    .back {
      display: inline-flex; align-items: center; gap: 4px;
      margin-bottom: 16px; text-decoration: none; color: #1976d2;
    }
    h1 { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
    .ml { margin-left: 4px; }
    .relais-after-steps { display: block; margin-top: 16px; }
    @media print { .relais-after-steps { display: none; } }
    .empty { color: #757575; margin: 0 0 8px 56px; }
    .imported { color: #616161; margin: 0 0 12px; }
    .steps mat-card-content { display: flex; flex-direction: column; gap: 8px; padding-top: 16px; }
    .step {
      display: flex; align-items: center; gap: 16px;
      padding: 12px 0; border-top: 1px solid #eee;
    }
    .step:first-child { border-top: none; }
    .step-num {
      width: 36px; height: 36px; border-radius: 50%; flex: 0 0 36px;
      background: #1976d2; color: #fff; font-weight: 700;
      display: flex; align-items: center; justify-content: center;
    }
    .step-body { flex: 1 1 auto; }
    .step-title { font-weight: 600; font-size: 1.05em; }
    .step-help { color: #757575; font-size: 0.9em; }
    .step-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .rounds { display: flex; flex-direction: column; gap: 6px; margin: 0 0 8px 52px; }
    .round-row {
      display: flex; align-items: center; gap: 16px; flex-wrap: wrap;
      padding: 8px 12px; background: #f5f7fa; border-radius: 8px;
    }
    .round-name { font-weight: 600; min-width: 90px; }
    .round-progress { flex: 1 1 auto; }
    .round-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    mat-chip.done { background: #c8e6c9; }
    mat-chip.level-chip { background: #e1f5fe; }
    .mode-card { margin-bottom: 16px; }
    .mode-row { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; padding-top: 12px; }
    .mode-title { font-weight: 600; }
    .mode-help { color: #757575; font-size: 0.9em; }
    .mode-select { min-width: 260px; margin-bottom: -1.25em; }
    .spacer { flex: 1 1 auto; }
  `,
})
export class SubTournamentDetailPage implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snack = inject(MatSnackBar);
  protected auth = inject(AuthService);
  protected settings = inject(AppSettings);

  loading = signal(true);
  busy = signal(false);
  sub = signal<SubTournament | null>(null);
  rounds = signal<Round[]>([]);
  progress = signal<Record<number, { tables: number; validated: number }>>({});

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.api.subTournament(id).subscribe({
      next: (s) => {
        this.sub.set(s);
        this.loadRounds(id);
      },
      error: () => {
        this.snack.open('Tournoi introuvable', 'Fermer', { duration: 3000 });
        this.loading.set(false);
        this.router.navigate(['/tournaments']);
      },
    });
  }

  loadRounds(subId: number): void {
    this.api.rounds(subId).subscribe({
      next: (rounds) => {
        this.rounds.set(rounds);
        this.loading.set(false);
        for (const r of rounds) this.loadProgress(r.id);
      },
      error: () => this.loading.set(false),
    });
  }

  // Avancement de la saisie : nb de tables mises en place vs validées.
  private loadProgress(roundId: number): void {
    this.api.round(roundId).subscribe((round) => {
      const tables = round.tables?.length ?? 0;
      this.api.tableResults(roundId).subscribe({
        next: (results: TableResult[]) => {
          const validated = results.filter((t) => !!t.validated).length;
          this.progress.update((m) => ({ ...m, [roundId]: { tables, validated } }));
        },
        error: () =>
          this.progress.update((m) => ({ ...m, [roundId]: { tables, validated: 0 } })),
      });
    });
  }

  isLastRound(r: Round): boolean {
    const rounds = this.rounds();
    return rounds.length > 0 && r.round_number === rounds[rounds.length - 1].round_number;
  }

  modeHelp(s: SubTournament): string {
    switch (s.placement_mode ?? 'movement') {
      case 'level':
        return 'Chaque manche regroupe les joueurs de même niveau, d’après le classement en cours.';
      case 'level_last':
        return 'Mouvement standard, puis dernière manche entre joueurs de même niveau.';
      default:
        return 'Mouvement standard : Nord fixe, Sud +1, Est +2, Ouest −2.';
    }
  }

  // Le mode se change en cours de soirée : il ne s'applique qu'aux manches
  // générées ensuite, celles déjà en place ne bougent pas.
  setPlacementMode(s: SubTournament, mode: PlacementMode): void {
    if ((s.placement_mode ?? 'movement') === mode) return;
    this.api.updateSubTournament(s.id, { ...s, placement_mode: mode }).subscribe({
      next: (updated) => {
        this.sub.set(updated);
        this.snack.open(
          'Mode enregistré. Il s’applique aux manches générées à partir de maintenant.',
          'Fermer',
          { duration: 5000 }
        );
      },
      error: (err) =>
        this.snack.open(err?.error?.error || 'Erreur', 'Fermer', { duration: 3000 }),
    });
  }

  // Supprimer une manche : les manches suivantes sont renumérotées par le
  // serveur, la liste reste 1, 2, 3…
  removeRound(s: SubTournament, r: Round): void {
    const nb = this.rounds().length;
    const after = nb - r.round_number;
    let msg = `Supprimer la manche ${r.round_number} ?\n\nSa mise en place et les scores saisis seront perdus.`;
    if (after > 0) {
      msg += `\nLes ${after} manche(s) suivante(s) seront renumérotées.`;
    }
    if (!confirm(msg)) return;
    // Double confirmation : la perte est définitive et le premier « OK » part
    // vite (retour terrain n°13).
    if (
      !confirm(
        `Dernière vérification : la manche ${r.round_number} et ses scores seront perdus définitivement.\n\nConfirmer la suppression ?`
      )
    ) {
      return;
    }
    this.busy.set(true);
    this.api.deleteRound(r.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.snack.open(`Manche ${r.round_number} supprimée`, 'Fermer', { duration: 2500 });
        this.loadRounds(s.id);
      },
      error: (err) => {
        this.busy.set(false);
        this.snack.open(err?.error?.error || 'Suppression impossible', 'Fermer', {
          duration: 4000,
        });
      },
    });
  }

  isTeam(s: SubTournament): boolean {
    return Number(s.team_size ?? 0) > 0;
  }

  modeLabel(s: SubTournament): string {
    return s.placement_mode === 'level'
      ? 'tables par niveau'
      : 'dernière manche par niveau';
  }

  // La prochaine manche à générer est-elle formée par niveau ? Elle dépend
  // alors du classement, donc elle se génère seule, après la précédente.
  nextIsByLevel(s: SubTournament): boolean {
    const next = this.rounds().length + 1;
    const mode = s.placement_mode ?? 'movement';
    if (next < 2) return false;
    if (mode === 'level') return true;
    return mode === 'level_last' && next >= Number(s.rounds_planned ?? 0);
  }

  // Une seule manche, formée d'après le classement cumulé. Le serveur refuse
  // tant que les tables des manches précédentes ne sont pas toutes validées.
  generateNextLevel(s: SubTournament): void {
    this.busy.set(true);
    this.api.createRound(s.id).subscribe({
      next: (r) =>
        this.api.generatePlacement(r.id).subscribe({
          next: () => {
            this.busy.set(false);
            this.snack.open(
              `Manche ${r.round_number} formée par niveau — pensez à réimprimer le placement et les feuilles de marque`,
              'Fermer',
              { duration: 6000 }
            );
            this.loadRounds(s.id);
          },
          error: (err) => {
            // La manche a été créée mais reste sans placement : on la retire
            // pour que le bouton reste proposé une fois la saisie terminée.
            this.api.deleteRound(r.id).subscribe({
              next: () => this.loadRounds(s.id),
              error: () => this.loadRounds(s.id),
            });
            this.busy.set(false);
            this.snack.open(
              err?.error?.error || 'Placement par niveau impossible',
              'Fermer',
              { duration: 7000 }
            );
          },
        }),
      error: (err) => {
        this.busy.set(false);
        this.snack.open(err?.error?.error || 'Erreur création manche', 'Fermer', {
          duration: 3000,
        });
      },
    });
  }

  // Manches 2..N prévues, créées et placées à la suite (mouvement
  // déterministe à partir de la manche précédente).
  generateMissing(s: SubTournament): void {
    const planned = Number(s.rounds_planned ?? 0);
    const missing = planned - this.rounds().length;
    if (missing <= 0) return;
    this.busy.set(true);
    const step = (left: number): void => {
      if (left === 0) {
        this.busy.set(false);
        this.snack.open(`${planned} manches générées`, 'Fermer', { duration: 2500 });
        this.loadRounds(s.id);
        return;
      }
      this.api.createRound(s.id).subscribe({
        next: (r) =>
          this.api.generatePlacement(r.id).subscribe({
            next: () => step(left - 1),
            error: (err) => {
              this.busy.set(false);
              this.snack.open(err?.error?.error || 'Mise en place impossible', 'Fermer', { duration: 4000 });
              this.loadRounds(s.id);
            },
          }),
        error: (err) => {
          this.busy.set(false);
          this.snack.open(err?.error?.error || 'Erreur création manche', 'Fermer', { duration: 3000 });
          this.loadRounds(s.id);
        },
      });
    };
    step(missing);
  }

  newRound(): void {
    const s = this.sub();
    if (!s) return;
    const n = this.rounds().length + 1;
    if (n === 1) {
      // La manche 1 se crée depuis le tirage au sort (elle a besoin des équipes).
      this.router.navigate(['/sub-tournaments', s.id, this.isTeam(s) ? 'squads' : 'teams']);
      return;
    }
    if (!confirm(`Créer la manche ${n} et générer sa mise en place ?`)) return;
    this.busy.set(true);
    this.api.createRound(s.id).subscribe({
      next: (round) => {
        this.api.generatePlacement(round.id).subscribe({
          next: () => {
            this.busy.set(false);
            this.snack.open(`Manche ${round.round_number} créée`, 'Fermer', { duration: 2000 });
            this.loadRounds(s.id);
          },
          error: (err) => {
            this.busy.set(false);
            this.snack.open(
              `Manche ${round.round_number} créée, mais mise en place impossible : ` +
                (err?.error?.error || 'erreur inconnue'),
              'Fermer',
              { duration: 5000 }
            );
            this.loadRounds(s.id);
          },
        });
      },
      error: (err) => {
        this.busy.set(false);
        this.snack.open(err?.error?.error || 'Erreur création manche', 'Fermer', {
          duration: 3000,
        });
      },
    });
  }
}
