import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { switchMap } from 'rxjs';

import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { provideNativeDateAdapter } from '@angular/material/core';

import { ApiService } from '../../core/api.service';
import { Club, SubTournament } from '../../core/api.types';

export interface EventDialogData {
  kind: 'single' | 'team';
}

// Création d'un tournoi unique (simple ou par équipes) : le tournoi et sa
// soirée sont créés ensemble ; renvoie la soirée créée.
@Component({
  selector: 'app-event-dialog',
  providers: [provideNativeDateAdapter()],
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatButtonModule, MatButtonToggleModule, MatDatepickerModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.kind === 'team' ? 'Nouveau tournoi par équipes' : 'Nouveau tournoi simple' }}</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="form">
        <mat-form-field appearance="outline">
          <mat-label>Nom du tournoi</mat-label>
          <input matInput formControlName="name" maxlength="50" placeholder="ex : Tournoi de Noël" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Date</mat-label>
          <input matInput [matDatepicker]="picker" formControlName="date" />
          <mat-datepicker-toggle matIconSuffix [for]="picker" />
          <mat-datepicker #picker />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Club</mat-label>
          <mat-select formControlName="club_id">
            <mat-option [value]="null">— aucun —</mat-option>
            @for (c of clubs(); track c.id) {
              <mat-option [value]="c.id">{{ c.name }} ({{ c.code }})</mat-option>
            }
          </mat-select>
        </mat-form-field>
        @if (data.kind === 'team') {
          <div class="team-size">
            <span>Équipes de</span>
            <mat-button-toggle-group formControlName="team_size">
              <mat-button-toggle [value]="2">2 joueurs</mat-button-toggle>
              <mat-button-toggle [value]="4">4 joueurs</mat-button-toggle>
            </mat-button-toggle-group>
          </div>
          <p class="hint">
            Les joueurs s'associent eux-mêmes. À chaque manche, les places sont
            tirées au sort : deux coéquipiers ne sont jamais à la même table.
          </p>
        }
        <mat-form-field appearance="outline">
          <mat-label>Manches prévues</mat-label>
          <input matInput type="number" min="1" max="12" formControlName="rounds_planned" />
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close()">Annuler</button>
      <button mat-flat-button color="primary" type="button" [disabled]="form.invalid || saving()" (click)="submit()">Créer</button>
    </mat-dialog-actions>
  `,
  styles: `
    .form { display: flex; flex-direction: column; gap: 4px; min-width: 420px; }
    mat-form-field { width: 100%; }
    .team-size { display: flex; align-items: center; gap: 12px; margin: 4px 0 8px; }
    .hint { margin: 0 0 12px; color: #5b6478; font-size: 0.88em; }
  `,
})
export class EventDialog implements OnInit {
  data = inject<EventDialogData>(MAT_DIALOG_DATA);
  ref = inject<MatDialogRef<EventDialog, SubTournament>>(MatDialogRef);
  private api = inject(ApiService);
  private fb = inject(FormBuilder);

  clubs = signal<Club[]>([]);
  saving = signal(false);

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
    date: [new Date() as Date | null],
    club_id: [null as number | null],
    team_size: [2],
    rounds_planned: [4, [Validators.required, Validators.min(1), Validators.max(12)]],
  });

  ngOnInit(): void {
    this.api.clubs().subscribe((clubs) => {
      this.clubs.set(clubs);
      if (clubs.length === 1) this.form.patchValue({ club_id: clubs[0].id });
      this.api.settings().subscribe((st) => {
        const id = Number(st.default_club_id);
        if (id > 0 && clubs.some((c) => c.id === id)) this.form.patchValue({ club_id: id });
        const n = Number(st.rounds_default);
        if (n >= 1 && n <= 12) this.form.patchValue({ rounds_planned: n });
      });
    });
  }

  submit(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    const d = v.date ? new Date(v.date.getTime() - v.date.getTimezoneOffset() * 60000) : null;
    const day = d ? d.toISOString().slice(0, 10) : null;
    // Code interne unique (le club ne le voit pas) : S- / E- + date + hasard.
    const code = `${this.data.kind === 'team' ? 'E' : 'S'}-${(day ?? '').replace(/-/g, '').slice(2)}-${Math.floor(Math.random() * 9000 + 1000)}`;
    this.saving.set(true);
    this.api
      .createTournament({ code, name: v.name.trim(), club_id: v.club_id, date: day, kind: this.data.kind })
      .pipe(
        switchMap((t) =>
          this.api.createSubTournament(t.id, {
            label: v.name.trim(),
            rounds_planned: v.rounds_planned,
            placement_mode: 'movement',
            ...(this.data.kind === 'team' ? { team_size: v.team_size } : {}),
          })
        )
      )
      .subscribe({
        next: (sub) => this.ref.close(sub),
        error: () => this.saving.set(false),
      });
  }
}
