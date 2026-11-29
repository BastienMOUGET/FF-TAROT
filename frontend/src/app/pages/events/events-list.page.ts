import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DatePipe } from '@angular/common';

import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { SubTournament, Tournament } from '../../core/api.types';
import { EventDialog } from './event-dialog';

// Liste des « Tournois simples » ou des « Tournois par équipes » (selon la
// route) : des tournois uniques, hors Challenge (migration 012). Chacun
// contient une seule soirée, ouverte directement.
@Component({
  selector: 'app-events-list',
  imports: [DatePipe, MatTableModule, MatButtonModule, MatIconModule, MatDialogModule, MatProgressSpinnerModule, MatSnackBarModule],
  template: `
    <div class="header">
      <h1>{{ title() }}</h1>
      @if (auth.isAdmin()) {
        <button mat-flat-button color="primary" (click)="create()">
          <mat-icon>add</mat-icon> {{ kind() === 'team' ? 'Nouveau tournoi par équipes' : 'Nouveau tournoi simple' }}
        </button>
      }
    </div>
    <p class="intro">
      @if (kind() === 'team') {
        Les joueurs s'associent par 2 ou par 4 ; à chaque manche, deux
        coéquipiers ne sont jamais à la même table. Classement des équipes par
        cumul des scores de leurs joueurs, et classement individuel.
      } @else {
        Une soirée unique, avec son propre classement, sans lien avec un
        Challenge.
      }
    </p>

    @if (loading()) {
      <mat-progress-spinner mode="indeterminate" diameter="40" />
    } @else if (events().length === 0) {
      <p class="empty">Aucun tournoi pour le moment.</p>
    } @else {
      <table mat-table [dataSource]="events()" class="mat-elevation-z2">
        <ng-container matColumnDef="date">
          <th mat-header-cell *matHeaderCellDef>Date</th>
          <td mat-cell *matCellDef="let t">{{ t.date | date: 'dd/MM/yyyy' }}</td>
        </ng-container>
        <ng-container matColumnDef="name">
          <th mat-header-cell *matHeaderCellDef>Nom</th>
          <td mat-cell *matCellDef="let t">{{ t.name }}</td>
        </ng-container>
        <ng-container matColumnDef="club">
          <th mat-header-cell *matHeaderCellDef>Club</th>
          <td mat-cell *matCellDef="let t">{{ t.club_name || '—' }}</td>
        </ng-container>
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let t">
            @if (auth.isAdmin()) {
              <button mat-icon-button color="warn" (click)="remove(t); $event.stopPropagation()" title="Supprimer ce tournoi">
                <mat-icon>delete</mat-icon>
              </button>
            }
            <button mat-icon-button color="primary" (click)="open(t)" title="Ouvrir">
              <mat-icon>arrow_forward</mat-icon>
            </button>
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="cols"></tr>
        <tr mat-row *matRowDef="let row; columns: cols" class="clickable" (click)="open(row)"></tr>
      </table>
    }
  `,
  styles: `
    .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
    h1 { margin: 0; }
    .intro { color: #5b6478; margin: 0 0 20px; max-width: 760px; }
    .empty { color: #757575; }
    table { width: 100%; }
    .clickable { cursor: pointer; }
  `,
})
export class EventsListPage implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);
  protected auth = inject(AuthService);

  kind = signal<'single' | 'team'>('single');
  title = computed(() => (this.kind() === 'team' ? 'Tournois par équipes' : 'Tournois simples'));
  events = signal<Tournament[]>([]);
  loading = signal(true);
  cols = ['date', 'name', 'club', 'actions'];

  ngOnInit(): void {
    this.route.data.subscribe((d) => {
      this.kind.set(d['kind'] === 'team' ? 'team' : 'single');
      this.load();
    });
  }

  load(): void {
    this.loading.set(true);
    this.api.tournaments(this.kind()).subscribe({
      next: (list) => {
        this.events.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  create(): void {
    const ref = this.dialog.open(EventDialog, { data: { kind: this.kind() } });
    ref.afterClosed().subscribe((sub?: SubTournament) => {
      if (sub) this.router.navigate(['/sub-tournaments', sub.id]);
    });
  }

  // Un tournoi simple / par équipes n'a qu'une soirée : on l'ouvre.
  open(t: Tournament): void {
    this.api.subTournaments(t.id).subscribe((subs) => {
      if (subs.length > 0) this.router.navigate(['/sub-tournaments', subs[0].id]);
      else this.snack.open('Ce tournoi n’a pas de soirée', 'Fermer', { duration: 3000 });
    });
  }

  remove(t: Tournament): void {
    if (!confirm(`Supprimer le tournoi « ${t.name} » ?\n\nSes manches, scores et classements seront perdus.`)) return;
    this.api.deleteTournament(t.id).subscribe({
      next: () => {
        this.snack.open('Tournoi supprimé', 'Fermer', { duration: 3000 });
        this.load();
      },
      error: (e) => alert(e?.error?.error || 'Suppression impossible'),
    });
  }
}
