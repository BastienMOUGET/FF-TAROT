import { Component, ElementRef, input, output, signal, viewChild } from '@angular/core';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';

import { Player } from '../core/api.types';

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
        <span class="msg" [class.ok]="m.ok">{{ m.text }}</span>
      }
    </div>
  `,
  styles: `
    .scan { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin: 4px 0 8px; }
    .scan-field { width: 260px; }
    .scan-field mat-icon { margin: 0 6px 0 10px; color: #5b6478; }
    .msg { font-weight: 600; color: #b26a00; }
    .msg.ok { color: #2e7d32; }
  `,
})
export class ScanCard {
  players = input<Player[]>([]);
  // Joueur reconnu, ou numéro inconnu (à créer).
  found = output<Player>();
  unknown = output<string>();

  message = signal<{ ok: boolean; text: string } | null>(null);
  private box = viewChild<ElementRef<HTMLInputElement>>('box');

  read(raw: string): void {
    const key = licenceKey(raw);
    if (!key) return;
    const p = this.players().find((x) => !x.is_relais && licenceKey(x.licence) === key);
    if (p) {
      this.message.set({ ok: true, text: `${p.name} ${p.firstname} (${raw.trim()})` });
      this.found.emit(p);
    } else {
      this.message.set({ ok: false, text: `Numéro ${raw.trim()} inconnu` });
      this.unknown.emit(raw.trim());
    }
    this.box()?.nativeElement.focus();
  }
}
