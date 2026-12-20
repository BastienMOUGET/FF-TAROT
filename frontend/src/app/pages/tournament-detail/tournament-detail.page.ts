import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';

import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { ApiService } from '../../core/api.service';
import { AppSettings } from '../../core/app-settings.service';
import { AuthService } from '../../core/auth.service';
import {
  ChallengeRanking,
  PlacementMode,
  SubTournament,
  Tournament,
} from '../../core/api.types';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/confirm-dialog';
import { ClubLogo } from '../../shared/club-logo';
import { RankingImportDialog } from './ranking-import-dialog';
import { shortTournamentLabel } from './challenge-labels';

// Vocabulaire du club (retour terrain) : un "Challenge" (tournament) regroupe
// des "Tournois" hebdomadaires (sub_tournaments). Le libellé par défaut d'un
// tournoi est la date du jour sans séparateur — la forme utilisée par le
// club pour nommer ses fichiers de soirée (« 12092026 »).
function todayLabel(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}${mm}${d.getFullYear()}`;
}

@Component({
  selector: 'app-sub-tournament-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>Nouveau tournoi</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="form">
        <mat-form-field appearance="outline" class="full">
          <mat-label>Nom du tournoi (ex : date de la soirée)</mat-label>
          <input matInput formControlName="label" />
        </mat-form-field>
        <mat-form-field appearance="outline" class="full">
          <mat-label>Nombre de manches</mat-label>
          <input matInput type="number" min="1" max="12" formControlName="rounds_planned" />
        </mat-form-field>
        <mat-form-field appearance="outline" class="full">
          <mat-label>Formation des tables</mat-label>
          <mat-select formControlName="placement_mode">
            <mat-option value="movement">Mouvement standard</mat-option>
            <mat-option value="level_last">Dernière manche par niveau</mat-option>
            <mat-option value="level">Par niveau dès la manche 2</mat-option>
          </mat-select>
          <mat-hint>{{ modeHint() }}</mat-hint>
        </mat-form-field>
        @if (settings.pcnEnabled()) {
          <mat-form-field appearance="outline" class="full">
            <mat-label>Indice PCN (0 = pas de PCN)</mat-label>
            <input matInput type="number" formControlName="indice_pcn" />
          </mat-form-field>
        }
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Annuler</button>
      <button mat-flat-button color="primary" (click)="submit()">Créer</button>
    </mat-dialog-actions>
  `,
  styles: `.form { display: flex; flex-direction: column; } .full { width: 100%; }`,
})
export class SubTournamentDialog implements OnInit {
  private fb = inject(FormBuilder);
  data = inject<{ tournamentId: number }>(MAT_DIALOG_DATA);
  ref = inject<MatDialogRef<SubTournamentDialog>>(MatDialogRef);
  api = inject(ApiService);
  protected settings = inject(AppSettings);

  form = this.fb.nonNullable.group({
    label: [todayLabel(), Validators.required],
    rounds_planned: [4, [Validators.min(1), Validators.max(12)]],
    placement_mode: ['movement' as PlacementMode],
    indice_pcn: [0],
  });

  modeHint(): string {
    switch (this.form.getRawValue().placement_mode) {
      case 'level':
        return 'À chaque manche, les 4 meilleurs du classement en cours jouent ensemble. Chaque manche se génère après la précédente.';
      case 'level_last':
        return 'Mouvement standard, puis dernière manche entre joueurs de même niveau.';
      default:
        return 'Mouvement standard. Toutes les manches sont générées après le tirage au sort : feuilles de marque imprimables dès le début.';
    }
  }

  ngOnInit(): void {
    this.api.settings().subscribe((s) => {
      const n = Number(s.rounds_default);
      if (n >= 1 && n <= 12) this.form.patchValue({ rounds_planned: n });
    });
  }

  submit() {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.api
      .createSubTournament(this.data.tournamentId, {
        label: v.label,
        indice_pcn: v.indice_pcn,
        rounds_planned: v.rounds_planned,
        placement_mode: v.placement_mode,
      })
      .subscribe({
        next: (created) => this.ref.close(created),
        error: () => {},
      });
  }
}

@Component({
  selector: 'app-tournament-detail-page',
  imports: [
    RouterLink,
    DatePipe,
    MatCardModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    ClubLogo,
  ],
  template: `
    <a routerLink="/tournaments" class="back">
      <mat-icon>arrow_back</mat-icon> Retour aux challenges
    </a>

    @if (loading()) {
      <mat-progress-spinner mode="indeterminate" diameter="40" />
    } @else if (tournament(); as t) {
      <mat-card class="head">
        <mat-card-header>
          @if (renaming()) {
            <!-- Nom (demande du 2026-12-10) et code (demande du 2026-12-20)
                 du Challenge modifiables. -->
            <div mat-card-title class="rename">
              <label class="rename-field">
                <span>Code</span>
                <input #rc class="rename-code" [value]="t.code" maxlength="20" aria-label="Code du Challenge"
                       (keydown.enter)="saveName(t, rc.value, rn.value)" (keydown.escape)="renaming.set(false)" />
              </label>
              <label class="rename-field">
                <span>Nom</span>
                <input #rn class="rename-input" [value]="t.name" maxlength="150" aria-label="Nom du Challenge"
                       (keydown.enter)="saveName(t, rc.value, rn.value)" (keydown.escape)="renaming.set(false)" />
              </label>
              <button mat-flat-button color="primary" type="button" (click)="saveName(t, rc.value, rn.value)">Enregistrer</button>
              <button mat-button type="button" (click)="renaming.set(false)">Annuler</button>
            </div>
          } @else {
            <mat-card-title>Challenge {{ t.name }}</mat-card-title>
          }
          <mat-card-subtitle>
            {{ t.code }} ·
            @if (t.date) {
              {{ t.date | date: 'dd/MM/yyyy' }}
            } @else {
              date à définir
            }
            @if (t.club_name) {
              · {{ t.club_name }}
            }
            @if (isClosed(t)) {
              · <strong class="closed-label">clôturé le {{ t.closed_at | date: 'dd/MM/yyyy' }}</strong>
            }
          </mat-card-subtitle>
        </mat-card-header>
        <!-- Clôture d'un Challenge terminé (migration 014) : double
             confirmation ; plus d'ajout, d'import ni de retrait de tournoi. -->
        @if (auth.isAdmin()) {
          <mat-card-actions align="end">
            @if (!renaming()) {
              <button mat-stroked-button (click)="startRename()">
                <mat-icon>edit</mat-icon> Modifier le nom et le code
              </button>
            }
            @if (isClosed(t)) {
              <button mat-stroked-button (click)="reopen(t)">
                <mat-icon>lock_open</mat-icon> Rouvrir le Challenge
              </button>
            } @else {
              <button mat-stroked-button color="warn" (click)="close(t)">
                <mat-icon>lock</mat-icon> Clôturer le Challenge
              </button>
            }
          </mat-card-actions>
        }
      </mat-card>

      <!-- 1. Les tournois hebdomadaires : c'est ce qu'on gère le soir même,
           donc en haut, avec le bouton d'ajout. -->
      <div class="section-head">
        <h2>Tournois ({{ subs().length }})</h2>
        @if (!isClosed(t)) {
        <div class="section-actions">
          <button mat-stroked-button (click)="importSub()">
            <mat-icon>upload</mat-icon> Importer un tournoi (CSV)
          </button>
          <button mat-flat-button color="primary" (click)="addSub()">
            <mat-icon>add</mat-icon> Ajouter un tournoi
          </button>
        </div>
        } @else {
          <span class="closed-note"><mat-icon>lock</mat-icon> Challenge clôturé : ses tournois ne changent plus.</span>
        }
      </div>

      @if (subs().length === 0) {
        <p class="empty">
          Aucun tournoi pour l'instant. Clique sur « Ajouter un tournoi » pour
          créer la soirée du jour.
        </p>
      } @else {
        <div class="subs">
          @for (sub of subs(); track sub.id) {
            <mat-card class="sub-card">
              <mat-card-content>
                <a class="sub-link" [routerLink]="subLink(sub)">
                  <div class="sub-title">
                    <mat-icon>{{ sub.imported ? 'upload_file' : 'event' }}</mat-icon>
                    <span>{{ sub.label }}</span>
                    @if (sub.imported) {
                      <mat-chip class="ml">importé</mat-chip>
                    }
                    @if (settings.pcnEnabled() && +sub.indice_pcn > 0) {
                      <mat-chip class="ml">PCN {{ sub.indice_pcn }}</mat-chip>
                    }
                  </div>
                  <div class="sub-open">{{ sub.imported ? 'Classement' : 'Ouvrir' }} <mat-icon>chevron_right</mat-icon></div>
                </a>
                @if (!isClosed(t)) {
                  <button mat-icon-button color="warn" class="sub-delete" (click)="removeSub(sub)" title="Retirer ce tournoi du challenge">
                    <mat-icon>delete</mat-icon>
                  </button>
                }
              </mat-card-content>
            </mat-card>
          }
        </div>
      }

      <!-- 2. Le classement périodique, en bas : on le consulte, on ne le
           manipule pas pendant la soirée. -->
      <mat-card class="challenge-card">
        <mat-card-header>
          <app-club-logo [clubId]="t.club_id" [size]="48" class="head-logo" />
          <mat-card-title>Classement du Challenge {{ t.name }}</mat-card-title>
          <mat-card-subtitle>
            @if (t.club_name) { {{ t.club_name }} · }
            Cumul sur {{ challengeRanking()?.sub_tournaments_count ?? 0 }}
            tournoi(s) · PC = points Challenge
            @if (isClosed(t)) { · Classement définitif, Challenge clôturé le {{ t.closed_at | date: 'dd/MM/yyyy' }} }
          </mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <div class="challenge-bar no-print">
            <mat-button-toggle-group
              [value]="t.challenge_mode"
              (change)="setChallengeMode(t.id, $event.value)"
            >
              <mat-button-toggle value="place">Par place</mat-button-toggle>
              <mat-button-toggle value="raw">Par points</mat-button-toggle>
            </mat-button-toggle-group>
            <mat-button-toggle-group [value]="detailMode()" (change)="detailMode.set($event.value)">
              <mat-button-toggle value="pc">PC par tournoi</mat-button-toggle>
              <mat-button-toggle value="full">{{ settings.pcnEnabled() ? 'Points / Pcn / PC' : 'Points / PC' }}</mat-button-toggle>
            </mat-button-toggle-group>
            <span class="spacer"></span>
            <button mat-stroked-button (click)="print()">
              <mat-icon>print</mat-icon> Imprimer
            </button>
            <button mat-stroked-button (click)="pdf()">
              <mat-icon>picture_as_pdf</mat-icon> PDF
            </button>
          </div>

          <!-- Seuls les tournois terminés comptent, sans trou : on dit
               jusqu'où va le classement et ce qui attend. -->
          @if (challengeRanking()?.pending?.length) {
            <div class="pending no-print">
              <mat-icon>info</mat-icon>
              <div>
                <strong>
                  @if (challengeRanking()!.sub_tournaments.length > 0) {
                    Classement arrêté après « {{ challengeRanking()!.sub_tournaments[challengeRanking()!.sub_tournaments.length - 1].label }} ».
                  } @else {
                    Aucun tournoi terminé pour l'instant.
                  }
                </strong>
                Un tournoi compte une fois toutes ses manches prévues jouées
                et toutes ses tables validées, et seulement si les précédents
                sont terminés.
                <ul>
                  @for (p of challengeRanking()!.pending!; track p.id) {
                    <li>« {{ p.label }} » : {{ p.reason }}</li>
                  }
                </ul>
              </div>
            </div>
          }

          @if (challengeLoading()) {
            <mat-progress-spinner mode="indeterminate" diameter="30" />
          } @else if (
            !challengeRanking() || challengeRanking()!.ranking.length === 0
          ) {
            <p class="empty">
              Pas encore de classement : aucun tournoi terminé.
            </p>
          } @else {
            <!-- Format du classeur Excel du club (feuille « Général ») : une
                 colonne par tournoi, puis les totaux et le nombre de
                 participations. -->
            <!-- Au-delà de 26 tournois (16 en vue détaillée), l'impression se
                 répartit sur plusieurs pages A4, chacune avec les places, les
                 noms et les totaux ; l'écran garde un seul tableau. -->
            @for (chunk of tableChunks(); track chunk.from) {
            <div class="table-wrap" [class.print-chunk]="tableChunks().length > 1">
            @if (tableChunks().length > 1) {
              <p class="chunk-head">
                Tournois {{ chunk.from + 1 }} à {{ chunk.from + chunk.subs.length }}
                sur {{ challengeRanking()!.sub_tournaments.length }} — page
                {{ $index + 1 }}/{{ tableChunks().length }}
              </p>
            }
            <table
              class="challenge-table"
              [class.full]="detailMode() === 'full'"
              [class.dense]="density() === 'dense'"
              [class.very-dense]="density() === 'very-dense'"
            >
              <thead>
                <tr>
                  <th rowspan="2" class="num sl">Place</th>
                  @if (!printing()) {
                    <th rowspan="2" class="sl">Licence</th>
                  }
                  <th rowspan="2" class="sl sl-edge">Joueur</th>
                  @for (st of chunk.subs; track st.id) {
                    <th class="tour" [attr.colspan]="dateSpan()" [title]="st.label + ' — ' + st.players + ' joueurs'">
                      <span class="tour-label">{{ shortLabel(st.label) }}</span>
                    </th>
                  }
                  @if (detailMode() === 'full' || !printing()) {
                    <th rowspan="2" class="num total sr sr-edge">Points</th>
                  }
                  @if (showPcn()) {
                    <th rowspan="2" class="num total sr">Pcn</th>
                  }
                  <th rowspan="2" class="num total pc sr">PC</th>
                  <th rowspan="2" class="num total sr" title="Nombre de participations">
                    {{ density() === 'normal' ? 'Particip.' : 'Part.' }}
                  </th>
                </tr>
                <tr>
                  @for (st of chunk.subs; track st.id) {
                    @if (detailMode() === 'full') {
                      <th class="num sub">Pts</th>
                      @if (showPcn()) {
                        <th class="num sub">Pcn</th>
                      }
                      <th class="num sub">PC</th>
                    } @else {
                      <th class="num sub">PC</th>
                    }
                  }
                </tr>
              </thead>
              <tbody>
                @for (e of challengeRanking()!.ranking; track e.player_id) {
                  <tr [class.first]="e.place === 1">
                    <td class="num sl">{{ e.place }}</td>
                    @if (!printing()) {
                      <td class="lic sl">{{ e.licence || '' }}</td>
                    }
                    <td class="name sl sl-edge">{{ e.name }} {{ e.firstname }}</td>
                    @for (d of e.details.slice(chunk.from, chunk.from + chunk.subs.length); track $index) {
                      @if (detailMode() === 'full') {
                        <td class="num">{{ d ? d.points : '' }}</td>
                        @if (showPcn()) {
                          <td class="num">{{ d ? d.pcn : '' }}</td>
                        }
                        <td class="num pc">{{ d ? d.pc : '' }}</td>
                      } @else {
                        <td class="num pc">{{ d ? d.pc : '' }}</td>
                      }
                    }
                    @if (detailMode() === 'full' || !printing()) {
                      <td class="num total sr sr-edge">{{ e.total_points }}</td>
                    }
                    @if (showPcn()) {
                      <td class="num total sr">{{ e.total_pcn }}</td>
                    }
                    <td class="num total pc strong sr">{{ e.points }}</td>
                    <td class="num total sr">{{ e.sub_tournaments_played }}</td>
                  </tr>
                }
              </tbody>
            </table>
            </div>
            }
            <p class="print-hint no-print">
              Impression en paysage. Au-delà de 26 tournois (16 en vue
              détaillée), le classement s'imprime sur plusieurs pages, avec les
              noms et les totaux sur chacune.
            </p>
          }
        </mat-card-content>
      </mat-card>
    }
  `,
  styles: `
    .back {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-bottom: 16px;
      text-decoration: none;
      color: #1976d2;
    }
    .head { margin-bottom: 24px; }
    .ml { margin-left: 8px; }
    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 24px 0 12px;
    }
    .empty { color: #757575; }
    .subs {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 12px;
      margin-bottom: 32px;
    }
    .section-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .sub-card { transition: box-shadow 0.15s; }
    .sub-card:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.18); }
    .sub-card mat-card-content { display: flex; align-items: center; gap: 8px; padding-top: 16px; }
    .sub-link {
      flex: 1 1 auto; display: flex; align-items: center; justify-content: space-between;
      text-decoration: none; color: inherit; cursor: pointer;
    }
    .sub-delete { flex: 0 0 auto; }
    .challenge-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .pending {
      display: flex; gap: 10px; align-items: flex-start;
      margin: 12px 0 4px; padding: 10px 14px; border-radius: 10px;
      background: #fff8e1; color: #6d4c00; font-size: 0.92em; line-height: 1.4;
    }
    .pending mat-icon { color: #f9a825; flex: 0 0 auto; }
    .pending ul { margin: 4px 0 0; padding-left: 18px; }
    .spacer { flex: 1 1 auto; }
    /* Un trimestre compte jusqu'à 15 tournois : en vue détaillée cela fait
       plus de 50 colonnes. La police se réduit avec le nombre de tournois
       pour rester imprimable en paysage sur une feuille A4. */
    .challenge-table.dense { font-size: 0.82em; }
    .challenge-table.dense th, .challenge-table.dense td { padding: 3px 5px; }
    .challenge-table.very-dense { font-size: 0.72em; }
    .challenge-table.very-dense th, .challenge-table.very-dense td { padding: 2px 3px; }
    @media print {
      @page { size: A4 landscape; margin: 8mm; }
      .back, .head, .section-head, .subs { display: none !important; }
      .challenge-card { box-shadow: none !important; }
      .table-wrap { overflow: visible; }
      .challenge-table { font-size: 8.5pt; width: 100%; table-layout: auto; }
      .challenge-table th, .challenge-table td { padding: 1px 3px; }
      .challenge-table.dense { font-size: 7.5pt; }
      .challenge-table.very-dense { font-size: 6.5pt; letter-spacing: -0.2px; }
      .challenge-table tr.first td { background: #ffe082 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .print-chunk + .print-chunk { break-before: page; page-break-before: always; }
      .chunk-head { margin: 0 0 4px; font-size: 9pt; font-weight: 600; }
    }
    .closed-label { color: #8a5a00; }
    .closed-note { display: inline-flex; align-items: center; gap: 6px; color: #8a5a00; font-weight: 500; }
    .sub-title { display: flex; align-items: center; gap: 8px; font-size: 1.15em; font-weight: 500; }
    .sub-open { display: flex; align-items: center; color: #1976d2; font-size: 0.9em; }
    .challenge-card mat-card-content { display: flex; flex-direction: column; gap: 12px; }
    .head-logo { margin-right: 12px; }
    .rename { display: flex; align-items: flex-end; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
    .rename-field { display: flex; flex-direction: column; gap: 2px; font-size: 13px; line-height: 1.3; color: #5b6478; }
    .rename-input, .rename-code { font: inherit; font-size: 18px; padding: 6px 10px; border: 1px solid #90a4c8; border-radius: 6px; }
    .rename-input { min-width: 320px; }
    .rename-code { width: 150px; }
    .table-wrap { overflow-x: auto; }
    .challenge-table { border-collapse: collapse; white-space: nowrap; font-size: 0.92em; }
    .challenge-table th, .challenge-table td {
      text-align: left; padding: 4px 8px; border-bottom: 1px solid #eee;
    }
    .challenge-table th { background: #f5f5f5; vertical-align: bottom; }
    .challenge-table th.tour { text-align: center; border-left: 1px solid #ddd; font-weight: 500; }
    .challenge-table th.sub { font-size: 0.8em; color: #757575; font-weight: 500; }
    .challenge-table .num { text-align: right; }
    .challenge-table .lic { color: #757575; font-size: 0.85em; }
    .challenge-table .name { white-space: nowrap; }
    .challenge-table .pc { font-weight: 600; }
    .challenge-table .total { border-left: 2px solid #bdbdbd; background: #fafafa; }
    .challenge-table .strong { font-weight: 700; }
    .print-hint { color: #757575; font-size: 0.85em; margin: 8px 0 0; }
    .challenge-table tr.first td { background: rgba(255, 215, 0, 0.25); font-weight: 600; }
    /* Titre de tournoi court (« 02/09 ») ; un nom sans date passe à la ligne
       plutôt que d'élargir la colonne. */
    /* La largeur maximale d'une cellule d'en-tête est ignorée par les
       navigateurs : c'est un bloc intérieur qui la limite. Un nom long
       (sans date) passe à la ligne ; seul un mot plus long que la colonne est
       coupé (« break-word » : une date comme « 02/09 » n'est jamais coupée). */
    .challenge-table th.tour .tour-label {
      display: inline-block; max-width: 5em; white-space: normal;
      overflow-wrap: break-word; line-height: 1.15; vertical-align: bottom;
    }
    /* Écran : Place / Licence / Joueur figés à gauche, totaux figés à droite,
       les tournois défilent entre les deux. Positions posées par
       stickColumns() d'après la largeur réelle des colonnes. */
    @media screen {
      /* Bordures séparées : en mode « collapse », le trait entre deux
         colonnes n'appartient à aucune cellule et le texte des tournois qui
         défilent transparaissait à travers les colonnes figées. */
      .challenge-table { border-collapse: separate; border-spacing: 0; }
      .challenge-table .sl, .challenge-table .sr { position: sticky; z-index: 2; background: #fff; }
      .challenge-table .sr { background: #fafafa; }
      .challenge-table th.sl, .challenge-table th.sr { background: #f5f5f5; z-index: 3; }
      .challenge-table tr.first td.sl, .challenge-table tr.first td.sr { background: #fff3c4; }
      .challenge-table .sl-edge { box-shadow: inset -1px 0 0 #d6dbe3, 4px 0 6px -4px rgba(16, 24, 40, 0.18); }
      .challenge-table .sr-edge { box-shadow: -4px 0 6px -4px rgba(16, 24, 40, 0.18); }
    }
  `,
})
export class TournamentDetailPage implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snack = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  protected settings = inject(AppSettings);
  protected auth = inject(AuthService);

  loading = signal(true);
  tournament = signal<Tournament | null>(null);
  subs = signal<SubTournament[]>([]);
  challengeRanking = signal<ChallengeRanking | null>(null);
  challengeLoading = signal(false);
  detailMode = signal<'pc' | 'full'>('pc');
  // Vrai le temps de l'impression. Les colonnes superflues au papier sont
  // alors retirées du RENDU, et non masquées en CSS : masquer une cellule
  // sans masquer son en-tête décalait toute la ligne d'une colonne — c'est
  // ce qui mettait les PC sous l'en-tête « Joueur » (retour terrain n°18).
  printing = signal(false);
  // Largeur d'un groupe de dates : Pts + Pcn + PC à l'écran, Pts + PC au
  // papier, ou la seule colonne PC en vue « PC par tournoi ».
  shortLabel = shortTournamentLabel;

  // Positions des colonnes figées : chaque cellule .sl reçoit la somme des
  // largeurs des colonnes figées à sa gauche, chaque .sr celle des colonnes
  // à sa droite. Recalculé à chaque changement du tableau.
  private stickEffect = effect(() => {
    this.challengeRanking();
    this.detailMode();
    this.density();
    this.printing();
    this.settings.pcnEnabled();
    setTimeout(() => this.stickColumns(), 0);
  });

  private stickColumns(): void {
    const table = document.querySelector<HTMLTableElement>('.challenge-table');
    if (!table) return;
    for (const row of Array.from(table.rows)) {
      const left = Array.from(row.querySelectorAll<HTMLElement>('.sl'));
      let x = 0;
      for (const c of left) { c.style.left = x + 'px'; x += c.getBoundingClientRect().width; }
      const right = Array.from(row.querySelectorAll<HTMLElement>('.sr')).reverse();
      x = 0;
      for (const c of right) { c.style.right = x + 'px'; x += c.getBoundingClientRect().width; }
    }
  }

  // Colonnes Pcn : à l'écran seulement, et si l'option « Calcul des PCN »
  // est active (Administration → Paramètres, migration 013).
  showPcn = computed(() => !this.printing() && this.settings.pcnEnabled());

  // Tournois par page imprimée : un seul tableau à l'écran ; à l'impression,
  // des pages équilibrées de 26 tournois au plus (16 en vue détaillée).
  tableChunks = computed(() => {
    const subs = this.challengeRanking()?.sub_tournaments ?? [];
    const per = this.detailMode() === 'full' ? 16 : 26;
    if (!this.printing() || subs.length <= per) return [{ from: 0, subs }];
    const pages = Math.ceil(subs.length / per);
    const size = Math.ceil(subs.length / pages);
    const out: { from: number; subs: typeof subs }[] = [];
    for (let i = 0; i < subs.length; i += size) out.push({ from: i, subs: subs.slice(i, i + size) });
    return out;
  });

  dateSpan = computed(() =>
    this.detailMode() === 'full' ? (this.showPcn() ? 3 : 2) : 1
  );

  // Densité d'affichage : une colonne par tournoi en vue compacte, trois en
  // vue détaillée. Au-delà d'une quinzaine de colonnes, la police est
  // réduite pour tenir sur une page A4 en paysage.
  density = computed<'normal' | 'dense' | 'very-dense'>(() => {
    const n = Math.max(...this.tableChunks().map((c) => c.subs.length), 0);
    const cols = this.detailMode() === 'full' ? n * (this.settings.pcnEnabled() ? 3 : 2) : n;
    if (cols > 24) return 'very-dense';
    if (cols > 12) return 'dense';
    return 'normal';
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.api.tournament(id).subscribe({
      next: (t) => {
        this.tournament.set(t);
        this.api.subTournaments(id).subscribe((subs) => {
          // Le plus récent en premier : c'est celui de la soirée.
          this.subs.set([...subs].sort((a, b) => b.id - a.id));
          this.loading.set(false);
        });
        this.loadChallengeRanking(id);
      },
      error: () => {
        this.snack.open('Challenge introuvable', 'Fermer', { duration: 3000 });
        this.loading.set(false);
        this.router.navigate(['/tournaments']);
      },
    });
  }

  loadChallengeRanking(id: number): void {
    this.challengeLoading.set(true);
    this.api.challengeRanking(id).subscribe({
      next: (r) => {
        this.challengeRanking.set(r);
        this.challengeLoading.set(false);
      },
      error: () => this.challengeLoading.set(false),
    });
  }

  // Nom du Challenge : modifiable par l'administrateur, même clôturé (le
  // nom ne change aucun résultat). Le reste de la fiche est renvoyé tel quel.
  renaming = signal(false);
  startRename(): void {
    this.renaming.set(true);
    setTimeout(() => {
      const el = document.querySelector<HTMLInputElement>('.rename-input');
      el?.focus();
      el?.select();
    });
  }
  // Le code aussi (demande du 2026-12-20) : les tournois, manches et
  // classements sont rattachés au Challenge par son numéro interne, pas par
  // son code ; le changer ne touche à aucun résultat. Il reste unique.
  saveName(t: Tournament, codeValue: string, value: string): void {
    const code = codeValue.replace(/\s+/g, ' ').trim();
    const name = value.replace(/\s+/g, ' ').trim();
    if (!code) {
      this.snack.open('Le code ne peut pas être vide', 'Fermer', { duration: 3000 });
      return;
    }
    if (!name) {
      this.snack.open('Le nom ne peut pas être vide', 'Fermer', { duration: 3000 });
      return;
    }
    if (name === t.name && code === t.code) {
      this.renaming.set(false);
      return;
    }
    const what = code !== t.code && name !== t.name ? 'Nom et code' : code !== t.code ? 'Code' : 'Nom';
    this.api.updateTournament(t.id, { ...t, code, name }).subscribe({
      next: (updated) => {
        this.tournament.set(updated);
        this.renaming.set(false);
        this.snack.open(`${what} du Challenge enregistré${what === 'Nom et code' ? 's' : ''}`, 'Fermer', { duration: 2500 });
      },
      error: (err) =>
        this.snack.open(
          err?.status === 409 ? `Le code « ${code} » est déjà utilisé par un autre Challenge` : err?.error?.error || 'Enregistrement impossible',
          'Fermer',
          { duration: 5000 }
        ),
    });
  }

  setChallengeMode(id: number, mode: 'place' | 'raw'): void {
    const t = this.tournament();
    if (!t || t.challenge_mode === mode) return;
    this.api.updateTournament(id, { ...t, challenge_mode: mode }).subscribe({
      next: (updated) => {
        this.tournament.set(updated);
        this.loadChallengeRanking(id);
      },
      error: () =>
        this.snack.open('Erreur changement de mode', 'Fermer', {
          duration: 3000,
        }),
    });
  }

  subLink(sub: SubTournament): (string | number)[] {
    return sub.imported
      ? ['/sub-tournaments', sub.id, 'ranking']
      : ['/sub-tournaments', sub.id];
  }

  // On bascule en vue d'impression, on laisse Angular reconstruire le
  // tableau, puis on imprime — et on rétablit la vue d'écran ensuite.
  private withPrintView(run: () => void): void {
    this.printing.set(true);
    setTimeout(() => {
      run();
      setTimeout(() => this.printing.set(false), 500);
    }, 50);
  }

  print(): void {
    this.withPrintView(() => window.print());
  }

  // Le PDF passe par la fenêtre d'impression du navigateur : choisir
  // « Enregistrer au format PDF » (ou « Microsoft Print to PDF ») comme
  // imprimante. Aucune bibliothèque, même rendu que le papier.
  pdf(): void {
    this.snack.open(
      'Dans la fenêtre qui s’ouvre, choisissez « Enregistrer au format PDF » comme imprimante.',
      'OK',
      { duration: 6000 }
    );
    this.withPrintView(() => window.print());
  }

  private reloadSubs(tid: number): void {
    this.api.subTournaments(tid).subscribe((subs) => {
      this.subs.set([...subs].sort((a, b) => b.id - a.id));
    });
    this.loadChallengeRanking(tid);
  }

  importSub(): void {
    const t = this.tournament();
    if (!t) return;
    const ref = this.dialog.open(RankingImportDialog, {
      width: '760px',
      data: { tournamentId: t.id },
    });
    ref.afterClosed().subscribe((done) => {
      if (done) this.reloadSubs(t.id);
    });
  }

  isClosed(t: Tournament): boolean {
    return t.status === 'closed';
  }

  // Double confirmation : la fenêtre de l'application, puis celle du
  // navigateur, comme pour la suppression d'un Challenge.
  close(t: Tournament): void {
    const data: ConfirmDialogData = {
      title: `Clôturer le Challenge ${t.name} ?`,
      message:
        'Son classement devient définitif : plus aucun tournoi ne pourra y être ajouté, importé ni retiré, ' +
        'et le Challenge ne pourra plus être supprimé. Les classements restent consultables et imprimables. ' +
        'Un administrateur peut le rouvrir en cas d’erreur.',
      confirmLabel: 'Clôturer',
      danger: true,
    };
    this.dialog.open(ConfirmDialog, { data }).afterClosed().subscribe((ok) => {
      if (!ok) return;
      if (!confirm(`Dernière vérification : clôturer définitivement le Challenge « ${t.name} » ?`)) return;
      this.api.closeTournament(t.id).subscribe({
        next: (u) => {
          this.tournament.set(u);
          this.snack.open('Challenge clôturé', 'Fermer', { duration: 2500 });
        },
        error: (err) => this.snack.open(err?.error?.error || 'Clôture impossible', 'Fermer', { duration: 4000 }),
      });
    });
  }

  reopen(t: Tournament): void {
    const data: ConfirmDialogData = {
      title: `Rouvrir le Challenge ${t.name} ?`,
      message: 'Il redevient modifiable : on pourra de nouveau y ajouter, importer ou retirer des tournois.',
      confirmLabel: 'Rouvrir',
    };
    this.dialog.open(ConfirmDialog, { data }).afterClosed().subscribe((ok) => {
      if (!ok) return;
      this.api.reopenTournament(t.id).subscribe({
        next: (u) => {
          this.tournament.set(u);
          this.snack.open('Challenge rouvert', 'Fermer', { duration: 2500 });
        },
        error: (err) => this.snack.open(err?.error?.error || 'Réouverture impossible', 'Fermer', { duration: 4000 }),
      });
    });
  }

  removeSub(sub: SubTournament): void {
    const t = this.tournament();
    if (!t) return;
    const data: ConfirmDialogData = {
      title: `Retirer le tournoi ${sub.label} ?`,
      message: sub.imported
        ? 'Le classement importé est supprimé et sort du classement du Challenge.'
        : 'Ses inscriptions, manches et scores sont supprimés définitivement, et il sort du classement du Challenge.',
      confirmLabel: 'Retirer',
      danger: true,
    };
    const ref = this.dialog.open(ConfirmDialog, { data });
    ref.afterClosed().subscribe((ok) => {
      if (!ok) return;
      this.api.deleteSubTournament(sub.id).subscribe({
        next: () => {
          this.snack.open('Tournoi retiré du challenge', 'Fermer', { duration: 2000 });
          this.reloadSubs(t.id);
        },
        error: (err) =>
          this.snack.open(err?.error?.error || 'Suppression impossible', 'Fermer', {
            duration: 3000,
          }),
      });
    });
  }

  addSub() {
    const t = this.tournament();
    if (!t) return;
    const ref = this.dialog.open(SubTournamentDialog, {
      width: '450px',
      data: { tournamentId: t.id },
    });
    ref.afterClosed().subscribe((created: SubTournament | undefined) => {
      // Un tournoi créé s'ouvre directement sur sa page : la suite
      // (joueurs présents, tirage au sort) se fait là.
      if (created) this.router.navigate(['/sub-tournaments', created.id]);
    });
  }
}
