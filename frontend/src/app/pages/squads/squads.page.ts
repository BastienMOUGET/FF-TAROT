import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin, from, throwError } from 'rxjs';
import { catchError, concatMap, toArray } from 'rxjs/operators';

import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Player, Round, Squad, SubTournament } from '../../core/api.types';
import { PlayerDialog } from '../admin/dialogs/player-dialog';
import { ScanCard } from '../../shared/scan-card';
import { AppSettings } from '../../core/app-settings.service';

// Même découpage que Placement.Decompose côté serveur : [tables de 4, tables
// de 3], ou null si impossible (moins de 3 joueurs, ou 5).
function decompose(n: number): [number, number] | null {
  if (n < 3 || n === 5) return null;
  const threes = [0, 3, 2, 1][n % 4];
  const rest = n - threes * 3;
  if (rest < 0 || rest % 4 !== 0) return null;
  return [rest / 4, threes];
}

// Tournoi par équipes (migration 012) : les joueurs s'associent eux-mêmes par
// 2 ou par 4 ; une fois les équipes formées, toutes les manches prévues sont
// tirées au sort d'un coup, deux coéquipiers n'étant jamais à la même table.
@Component({
  selector: 'app-squads',
  imports: [
    RouterLink, FormsModule, MatCardModule, MatButtonModule, MatIconModule, MatCheckboxModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatProgressSpinnerModule, MatSnackBarModule, MatDialogModule, ScanCard,
  ],
  template: `
    @if (sub(); as s) {
      <a mat-button [routerLink]="['/sub-tournaments', s.id]"><mat-icon>arrow_back</mat-icon> {{ s.label }}</a>
      <h1>Équipes de {{ size() }} joueurs</h1>

      @if (locked()) {
        <p class="info">
          <mat-icon>lock</mat-icon>
          Le tirage est fait ({{ rounds().length }} manche{{ rounds().length > 1 ? 's' : '' }}) :
          la composition des équipes est figée. Un joueur absent peut être remplacé
          ci-dessous : le remplaçant prend sa place dans l'équipe et à ses tables.
        </p>
        <a mat-flat-button color="primary" [routerLink]="['/rounds', rounds()[0].id]">
          <mat-icon>table_restaurant</mat-icon> Voir les tables de la manche 1
        </a>
        @if (auth.isAdmin()) {
          <mat-card class="compose substitute">
            <mat-card-header><mat-card-title>Remplacer un joueur</mat-card-title></mat-card-header>
            <mat-card-content>
              <div class="compose-row">
                <mat-form-field appearance="outline" class="name">
                  <mat-label>Joueur absent</mat-label>
                  <mat-select [value]="subFrom()" (selectionChange)="subFrom.set($event.value)">
                    @for (q of squads(); track q.id) {
                      @for (m of q.players; track m.player_id) {
                        <mat-option [value]="m.player_id">{{ m.name }} {{ m.firstname }} — {{ q.name || 'Équipe ' + q.squad_number }}</mat-option>
                      }
                    }
                  </mat-select>
                </mat-form-field>
                <mat-form-field appearance="outline" class="name">
                  <mat-label>Remplaçant</mat-label>
                  <mat-select [value]="subTo()" (selectionChange)="subTo.set($event.value)">
                    @for (p of filtered(); track p.id) {
                      <mat-option [value]="p.id">{{ p.name }} {{ p.firstname }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
                <button mat-stroked-button (click)="newPlayer()"><mat-icon>person_add</mat-icon> Nouveau joueur</button>
                <button mat-flat-button color="primary" [disabled]="!subFrom() || !subTo() || saving()" (click)="substitute()">
                  <mat-icon>swap_horiz</mat-icon> Remplacer
                </button>
              </div>
            </mat-card-content>
          </mat-card>
        }
      }

      <div class="summary">
        <strong>{{ squads().length }}</strong> équipe{{ squads().length > 1 ? 's' : '' }},
        <strong>{{ squadPlayerCount() }}</strong> joueurs
        @if (plan(); as p) {
          → {{ p[0] + p[1] }} tables
          ({{ p[0] }} de 4@if (p[1] > 0) {, {{ p[1] }} de 3 avec un Relais})
        }
      </div>

      @if (!locked() && auth.isAdmin()) {
        <mat-card class="compose">
          <mat-card-header>
            <mat-card-title>Nouvelle équipe</mat-card-title>
            <mat-card-subtitle>Cochez les {{ size() }} joueurs qui se sont associés</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            @if (settings.barcodeEnabled()) {
              <app-scan-card [players]="players()" [already]="scanAlready" (refreshed)="players.set($event)" (found)="onScanFound($event)" (unknown)="newPlayer($event)" />
            }
            <div class="compose-row">
              <mat-form-field appearance="outline" class="filter">
                <mat-label>Rechercher un joueur</mat-label>
                <input matInput [ngModel]="filter()" (ngModelChange)="filter.set($event)" />
                <mat-icon matSuffix>search</mat-icon>
              </mat-form-field>
              <button mat-stroked-button (click)="newPlayer()"><mat-icon>person_add</mat-icon> Nouveau joueur</button>
              <!-- Doublon du bouton du bas : pas besoin de descendre sous la
                   liste des joueurs pour valider l'équipe. -->
              <span class="count">{{ selection().size }} / {{ size() }}</span>
              <button mat-flat-button color="primary" class="create-top" [disabled]="selection().size !== size() || saving()" (click)="createSquad()">
                <mat-icon>group_add</mat-icon> Créer l'équipe
              </button>
            </div>
            <div class="players">
              @for (p of filtered(); track p.id) {
                <mat-checkbox
                  [checked]="selection().has(p.id)"
                  [disabled]="!selection().has(p.id) && selection().size >= size()"
                  (change)="toggle(p.id)"
                >{{ p.name }} {{ p.firstname }}</mat-checkbox>
              } @empty {
                <p class="muted">Aucun joueur disponible.</p>
              }
            </div>
            <div class="compose-row">
              <mat-form-field appearance="outline" class="name">
                <mat-label>Nom de l'équipe (facultatif)</mat-label>
                <input matInput maxlength="100" [ngModel]="squadName()" (ngModelChange)="squadName.set($event)"
                       [placeholder]="'Équipe ' + (squads().length + 1)" />
              </mat-form-field>
              <span class="count">{{ selection().size }} / {{ size() }}</span>
              <button mat-flat-button color="primary" [disabled]="selection().size !== size() || saving()" (click)="createSquad()">
                <mat-icon>group_add</mat-icon> Créer l'équipe
              </button>
            </div>
          </mat-card-content>
        </mat-card>
      }

      <div class="squads">
        @for (q of squads(); track q.id) {
          <mat-card class="squad">
            <div class="squad-head">
              <span class="num">{{ q.squad_number }}</span>
              <span class="squad-name">{{ q.name || 'Équipe ' + q.squad_number }}</span>
              @if (!locked() && auth.isAdmin()) {
                <button mat-icon-button color="warn" title="Supprimer cette équipe" (click)="removeSquad(q)">
                  <mat-icon>delete</mat-icon>
                </button>
              }
            </div>
            <ul>
              @for (m of q.players; track m.player_id) {
                <li>{{ m.name }} {{ m.firstname }}</li>
              }
            </ul>
          </mat-card>
        }
      </div>

      @if (!locked() && auth.isAdmin()) {
        <div class="draw">
          @if (drawProblem(); as msg) {
            <p class="warn"><mat-icon>info</mat-icon> {{ msg }}</p>
          }
          <button mat-flat-button color="primary" [disabled]="!!drawProblem() || drawing()" (click)="draw()">
            <mat-icon>casino</mat-icon>
            Tirer au sort et générer les {{ planned() }} manche{{ planned() > 1 ? 's' : '' }}
          </button>
          @if (drawing()) { <mat-progress-spinner mode="indeterminate" diameter="24" /> }
        </div>
      }
    } @else {
      <mat-progress-spinner mode="indeterminate" diameter="40" />
    }
  `,
  styles: `
    h1 { margin: 8px 0 12px; }
    .info { display: flex; gap: 8px; align-items: center; background: #fff8e1; padding: 10px 14px; border-radius: 6px; }
    .summary { margin: 16px 0; font-size: 1.05em; }
    .compose { margin-bottom: 20px; }
    .substitute { margin-top: 16px; }
    .compose-row { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
    .filter { flex: 1; min-width: 240px; }
    .name { flex: 1; min-width: 240px; }
    .count { font-weight: 600; min-width: 48px; text-align: center; }
    .players { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 2px 12px;
               max-height: 320px; overflow-y: auto; margin-bottom: 12px; border: 1px solid #e0e0e0; border-radius: 6px; padding: 8px; }
    .muted { color: #757575; }
    .squads { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
    .squad { padding: 10px 14px; }
    .squad-head { display: flex; align-items: center; gap: 10px; }
    .num { background: #1976d2; color: #fff; border-radius: 50%; width: 26px; height: 26px; display: inline-flex;
           align-items: center; justify-content: center; font-weight: 600; font-size: 0.9em; }
    .squad-name { flex: 1; font-weight: 600; }
    ul { margin: 6px 0 0; padding-left: 20px; }
    .draw { margin: 24px 0; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
    .warn { display: flex; gap: 6px; align-items: center; color: #8a5a00; margin: 0; width: 100%; }
  `,
})
export class SquadsPage implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snack = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  protected auth = inject(AuthService);
  protected settings = inject(AppSettings);

  sub = signal<SubTournament | null>(null);
  squads = signal<Squad[]>([]);
  rounds = signal<Round[]>([]);
  players = signal<Player[]>([]);
  selection = signal<Set<number>>(new Set());
  filter = signal('');
  squadName = signal('');
  saving = signal(false);
  subFrom = signal<number | null>(null);
  subTo = signal<number | null>(null);
  drawing = signal(false);

  size = computed(() => Number(this.sub()?.team_size ?? 2));
  planned = computed(() => Math.max(1, Number(this.sub()?.rounds_planned ?? 4)));
  locked = computed(() => this.rounds().length > 0);
  squadPlayerCount = computed(() => this.squads().reduce((n, q) => n + q.players.length, 0));
  inSquad = computed(() => new Set(this.squads().flatMap((q) => q.players.map((m) => m.player_id))));
  plan = computed(() => decompose(this.squadPlayerCount()));
  filtered = computed(() => {
    const q = this.filter().trim().toLowerCase();
    return this.players()
      .filter((p) => !p.is_relais && !this.inSquad().has(p.id))
      .filter((p) => !q || `${p.name} ${p.firstname} ${p.licence ?? ''}`.toLowerCase().includes(q));
  });
  // Mêmes conditions que le serveur, vérifiées avant de créer la moindre
  // manche (une manche créée fige la composition).
  drawProblem = computed<string | null>(() => {
    const n = this.squadPlayerCount();
    if (this.squads().length < 2) return 'Il faut au moins 2 équipes.';
    const p = this.plan();
    if (!p) return `Placement impossible avec ${n} joueurs (ni tables de 4 ni de 3) : ajoutez ou retirez une équipe.`;
    if (p[0] + p[1] < this.size())
      return `Il faut au moins ${this.size()} tables pour que les ${this.size()} joueurs d'une équipe soient à des tables différentes : ajoutez des équipes.`;
    return null;
  });

  private subId = 0;

  ngOnInit(): void {
    this.subId = Number(this.route.snapshot.paramMap.get('id'));
    this.api.subTournament(this.subId).subscribe((s) => this.sub.set(s));
    this.api.players().subscribe((p) => this.players.set(p));
    this.reload();
  }

  reload(): void {
    forkJoin([this.api.squads(this.subId), this.api.rounds(this.subId)]).subscribe(([q, r]) => {
      this.squads.set(q);
      this.rounds.set([...r].sort((a, b) => a.round_number - b.round_number));
    });
  }

  toggle(id: number): void {
    this.selection.update((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  // Carte scannée : le joueur est coché pour l'équipe en cours de
  // composition (ou choisi comme remplaçant une fois le tirage fait).
  scanAlready = (p: Player): string | null => {
    if (this.inSquad().has(p.id)) return 'est déjà dans une équipe';
    if (!this.locked() && this.selection().has(p.id)) return 'est déjà sélectionné(e) pour cette équipe';
    return null;
  };

  onScanFound(p: Player): void {
    if (this.locked()) {
      this.subTo.set(p.id);
      return;
    }
    if (this.selection().size >= this.size()) {
      this.snack.open(`L'équipe a déjà ses ${this.size()} joueurs : créez-la d'abord`, 'Fermer', { duration: 2500 });
      return;
    }
    this.toggle(p.id);
  }

  // `licence` : numéro lu sur une carte inconnue, repris dans la fiche.
  newPlayer(licence?: string): void {
    this.dialog.open(PlayerDialog, { data: licence ? { licence } : {} }).afterClosed().subscribe((p: Player | undefined) => {
      if (!p) return;
      // Carte rattachée à une fiche existante : remplacée, pas ajoutée.
      const linked = this.players().some((x) => x.id === p.id);
      this.players.update((l) => (linked ? l.map((x) => (x.id === p.id ? p : x)) : [...l, p]));
      if (this.inSquad().has(p.id)) {
        this.snack.open(`${p.name} ${p.firstname} est déjà dans une équipe`, 'Fermer', { duration: 3000 });
        return;
      }
      if (this.locked()) this.subTo.set(p.id);
      else if (this.selection().size < this.size()) this.toggle(p.id);
    });
  }

  createSquad(): void {
    this.saving.set(true);
    this.api.createSquad(this.subId, [...this.selection()], this.squadName().trim() || undefined).subscribe({
      next: () => {
        this.saving.set(false);
        this.selection.set(new Set());
        this.squadName.set('');
        this.filter.set('');
        this.reload();
      },
      error: (e) => {
        this.saving.set(false);
        this.snack.open(e?.error?.error || 'Création impossible', 'Fermer', { duration: 4000 });
      },
    });
  }

  removeSquad(q: Squad): void {
    if (!confirm(`Supprimer l'équipe « ${q.name || 'Équipe ' + q.squad_number} » ?`)) return;
    this.api.deleteSquad(q.id).subscribe({
      next: () => this.reload(),
      error: (e) => this.snack.open(e?.error?.error || 'Suppression impossible', 'Fermer', { duration: 4000 }),
    });
  }

  substitute(): void {
    const from = this.subFrom(), to = this.subTo();
    if (!from || !to) return;
    this.saving.set(true);
    this.api.substitutePlayer(this.subId, from, to).subscribe({
      next: () => {
        this.saving.set(false);
        this.subFrom.set(null);
        this.subTo.set(null);
        this.snack.open('Joueur remplacé dans son équipe et à ses tables', 'Fermer', { duration: 3000 });
        this.reload();
      },
      error: (e) => {
        this.saving.set(false);
        this.snack.open(e?.error?.error || 'Remplacement impossible', 'Fermer', { duration: 4000 });
      },
    });
  }

  draw(): void {
    if (this.drawProblem()) return;
    this.drawing.set(true);
    from(Array.from({ length: this.planned() }))
      .pipe(
        concatMap(() =>
          this.api.createRound(this.subId).pipe(
            concatMap((r) =>
              this.api.generatePlacement(r.id).pipe(
                // Manche créée mais non placée : on la retire, sinon elle
                // figerait la composition des équipes.
                catchError((e) => this.api.deleteRound(r.id).pipe(concatMap(() => throwError(() => e))))
              )
            )
          )
        ),
        toArray()
      )
      .subscribe({
        next: (rounds) => {
          this.drawing.set(false);
          this.snack.open(`${rounds.length} manches tirées au sort`, 'Fermer', { duration: 2500 });
          this.router.navigate(['/rounds', rounds[0].id]);
        },
        error: (e) => {
          this.drawing.set(false);
          this.snack.open(e?.error?.error || 'Tirage impossible', 'Fermer', { duration: 5000 });
          this.reload();
        },
      });
  }
}
