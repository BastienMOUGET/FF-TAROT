import { Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';

import { Player } from '../core/api.types';
import { ApiService } from '../core/api.service';

// Numéro de licence comparable : chiffres seuls, sans zéros de tête
// (« 0123456 » et « 123456 » sont le même numéro).
export function licenceKey(v: string | null | undefined): string {
  return (v ?? '').replace(/\D/g, '').replace(/^0+/, '');
}

// Champ « Scanner une carte » (option Administration › Paramètres) : un
// lecteur de codes-barres USB se comporte comme un clavier, il tape le
// numéro lu puis Entrée. Les cartes FFT portent un code de 7 chiffres ; un
// numéro propre au club fonctionne de la même façon.
@Component({
  selector: 'app-scan-card',
  imports: [MatFormFieldModule, MatInputModule, MatIconModule],
  template: `
    <div class="scan">
      <mat-form-field appearance="outline" class="scan-field" subscriptSizing="dynamic">
        <mat-label>Scanner une carte</mat-label>
        <mat-icon matPrefix>qr_code_scanner</mat-icon>
        <input #box matInput autocomplete="off" inputmode="numeric" (keydown.enter)="read(box.value); box.value = ''" />
      </mat-form-field>
      @if (message(); as m) {
        <!-- Rejoué à chaque lecture, même message identique : un second
             passage de la même carte se voit. -->
        @for (k of [m.n]; track k) {
          <span class="msg" [class.ok]="m.ok">
            <mat-icon>{{ m.ok ? 'check_circle' : 'info' }}</mat-icon>{{ m.text }}
          </span>
        }
      }
    </div>
  `,
  styles: `
    .scan { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin: 4px 0 8px; }
    .scan-field { width: 260px; }
    .scan-field mat-icon { margin: 0 6px 0 10px; color: #5b6478; }
    .msg { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; color: #b26a00;
           animation: scan-flash 0.6s ease-out; }
    .msg.ok { color: #2e7d32; }
    .msg mat-icon { font-size: 20px; width: 20px; height: 20px; }
    @keyframes scan-flash { from { background: #fff3c4; } to { background: transparent; } }
  `,
})
export class ScanCard {
  players = input<Player[]>([]);
  // Carte déjà prise en compte (pointée, inscrite, dans une équipe…) :
  // renvoie la raison à afficher, ou null. Le joueur n'est alors pas émis.
  already = input<(p: Player) => string | null>(() => null);
  // Joueur reconnu, ou numéro inconnu (à créer).
  found = output<Player>();
  unknown = output<string>();
  // Liste des joueurs relue depuis la base (numéro absent de la page).
  refreshed = output<Player[]>();
  private api = inject(ApiService);

  message = signal<{ ok: boolean; text: string; n: number } | null>(null);
  private reads = 0;
  private box = viewChild<ElementRef<HTMLInputElement>>('box');

  private say(ok: boolean, text: string): void {
    this.message.set({ ok, text, n: ++this.reads });
  }

  read(raw: string): void {
    const key = licenceKey(raw);
    if (!key) return;
    const num = raw.trim();
    const match = (list: Player[]) => list.filter((x) => !x.is_relais && licenceKey(x.licence) === key);
    if (match(this.players()).length > 0) {
      this.handle(num, match(this.players()));
      return;
    }
    // Absent de la liste de la page : elle peut dater d'avant la création
    // du joueur (fiche ajoutée dans Joueurs, ou sur un autre poste). On
    // relit la base avant de proposer une création, qui serait refusée
    // (numéro déjà attribué).
    this.say(true, `Recherche du numéro ${num}…`);
    this.api.players().subscribe({
      next: (list) => {
        this.refreshed.emit(list);
        this.handle(num, match(list));
      },
      error: () => this.handle(num, []),
    });
  }

  private handle(num: string, hits: Player[]): void {
    if (hits.length > 1) {
      // « 0123456 » et « 123456 » sur deux fiches : ne pas choisir au hasard.
      this.say(false, `Numéro ${num} porté par ${hits.length} fiches (` +
        hits.map((h) => `${h.name} ${h.firstname}`).join(', ') + ') : à corriger dans Joueurs');
    } else if (hits.length === 1) {
      const p = hits[0];
      const why = this.already()(p);
      if (why) {
        this.say(false, `${p.name} ${p.firstname} ${why}`);
      } else {
        this.say(true, `${p.name} ${p.firstname} (${num})`);
        this.found.emit(p);
      }
    } else {
      // La fiche de création s'ouvre : le focus lui revient, pas au champ.
      this.say(false, `Numéro ${num} inconnu : fiche de création ouverte`);
      this.unknown.emit(num);
      return;
    }
    this.box()?.nativeElement.focus();
  }
}
