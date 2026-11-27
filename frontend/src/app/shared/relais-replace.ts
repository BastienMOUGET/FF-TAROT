import { Component, OnChanges, computed, inject, input, output, signal } from '@angular/core';
import { forkJoin, of, switchMap } from 'rxjs';

import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';

import { ApiService } from '../core/api.service';
import { Player, Round, RoundSeat, Team } from '../core/api.types';
import { PlayerDialog } from '../pages/admin/dialogs/player-dialog';

// Un joueur arrivé en retard prend la place d'un Relais — à tout moment :
// pendant la soirée comme après l'enregistrement du classement. Choix du
// club (2026-11-27) : il remplace le Relais à TOUTES les manches et reprend
// les points déjà marqués par ce Relais ; le serveur recalcule le classement
// du tournoi (et donc celui du Challenge). Ne s'affiche que s'il reste un
// Relais en jeu dans le tournoi.
@Component({
  selector: 'app-relais-replace',
  imports: [MatCardModule, MatButtonModule, MatIconModule, MatSelectModule, MatFormFieldModule],
  template: `
    @if (relaisSeats().length > 0) {
      <mat-card class="relais no-print">
        <mat-card-header>
          <mat-icon mat-card-avatar class="avatar">person_add</mat-icon>
          <mat-card-title>Un retardataire prend la place d'un Relais</mat-card-title>
          <mat-card-subtitle>
            Il joue à la place du Relais à toutes les manches et reprend les
            points déjà marqués par ce Relais. Le classement du tournoi et du
            Challenge est recalculé.
          </mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <div class="row">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Relais</mat-label>
              <mat-select [value]="relaisId()" (selectionChange)="relaisId.set($event.value)">
                @for (r of relaisSeats(); track r.player_id) {
                  <mat-option [value]="r.player_id">{{ r.name }} {{ r.firstname }} — table {{ r.table_number }} (Nord)</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <mat-icon class="arrow">arrow_forward</mat-icon>
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Joueur arrivé en retard</mat-label>
              <mat-select [value]="playerId()" (selectionChange)="playerId.set($event.value)">
                @for (p of available(); track p.id) {
                  <mat-option [value]="p.id">{{ p.name }} {{ p.firstname }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <button mat-stroked-button type="button" (click)="newPlayer()">
              <mat-icon>person_add_alt</mat-icon> Nouveau joueur
            </button>
            <button mat-flat-button color="primary" type="button" [disabled]="!relaisId() || !playerId() || busy()" (click)="replace()">
              Remplacer le Relais
            </button>
          </div>
        </mat-card-content>
      </mat-card>
    }
  `,
  styles: `
    .relais { margin-bottom: 24px; }
    .avatar {
      display: flex; align-items: center; justify-content: center;
      background: #e8f0fe; color: #1565c0; border-radius: 12px;
    }
    .row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding-top: 8px; }
    .row mat-form-field { width: 290px; }
    .arrow { color: #9aa4b5; }
  `,
})
export class RelaisReplace implements OnChanges {
  subTournamentId = input.required<number>();
  changed = output<void>();

  private api = inject(ApiService);
  private snack = inject(MatSnackBar);
  private dialog = inject(MatDialog);

  private players = signal<Player[]>([]);
  private teams = signal<Team[]>([]);
  relaisSeats = signal<RoundSeat[]>([]);
  relaisId = signal<number | null>(null);
  playerId = signal<number | null>(null);
  busy = signal(false);

  private registeredIds = computed(
    () => new Set(this.teams().flatMap((t) => t.players.map((p) => p.player_id)))
  );
  available = computed(() =>
    this.players()
      .filter((p) => !this.registeredIds().has(p.id) && !p.is_relais)
      .sort((a, b) => `${a.name} ${a.firstname}`.localeCompare(`${b.name} ${b.firstname}`))
  );

  ngOnChanges(): void {
    this.load();
  }

  private load(): void {
    const subId = this.subTournamentId();
    forkJoin([
      this.api.players(),
      this.api.teams(subId),
      this.api.rounds(subId).pipe(
        switchMap((rounds) => {
          if (rounds.length === 0) return of(null as Round | null);
          const first = rounds.reduce((a, b) => (a.round_number <= b.round_number ? a : b));
          return this.api.round(first.id);
        })
      ),
    ]).subscribe(([p, t, r]) => {
      this.players.set(p);
      this.teams.set(t);
      const seats: RoundSeat[] = [];
      for (const tb of r?.tables ?? []) for (const s of tb.seats) if (s.is_relais) seats.push(s);
      this.relaisSeats.set(seats);
      this.relaisId.set(seats.length === 1 ? seats[0].player_id : null);
      this.playerId.set(null);
    });
  }

  newPlayer(): void {
    const ref = this.dialog.open(PlayerDialog, { data: {} });
    ref.afterClosed().subscribe((created?: Player) => {
      if (!created) return;
      this.api.players().subscribe((p) => {
        this.players.set(p);
        this.playerId.set(created.id);
      });
    });
  }

  replace(): void {
    const rid = this.relaisId();
    const pid = this.playerId();
    if (!rid || !pid) return;
    const r = this.relaisSeats().find((s) => s.player_id === rid);
    const p = this.players().find((x) => x.id === pid);
    const who = p ? `${p.name} ${p.firstname}` : 'Ce joueur';
    const rel = r ? `${r.name} ${r.firstname} (table ${r.table_number}, Nord)` : 'ce Relais';
    if (!confirm(`${who} prend la place de ${rel} à toutes les manches, et reprend les points déjà marqués par ce Relais.\n\nLe classement du tournoi et du Challenge sera recalculé. Continuer ?`)) return;
    this.busy.set(true);
    this.api.substitutePlayer(this.subTournamentId(), rid, pid).subscribe({
      next: () => {
        this.busy.set(false);
        this.snack.open(`${who} remplace ${r ? r.name + ' ' + r.firstname : 'le Relais'} — classement recalculé.`, 'Fermer', { duration: 6000 });
        this.load();
        this.changed.emit();
      },
      error: (e) => {
        this.busy.set(false);
        alert(e?.error?.error || 'Remplacement impossible');
      },
    });
  }
}
