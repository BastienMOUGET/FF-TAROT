import { Injectable, computed, inject, signal } from '@angular/core';

import { ApiService } from './api.service';
import { Settings } from './api.types';

// Paramètres globaux de l'installation (Administration → Paramètres), lus
// une fois et partagés par tous les écrans.
//   pcn_enabled      option « Calcul des PCN » (migration 013) : '1' / '0'
//   default_club_id  club utilisateur : un seul club par installation ; il
//                    est attribué d'office aux nouveaux Challenges et tournois
//   season_start_month  début de la saison d'adhésion (1–12, 9 par défaut)
//   barcode_enabled  lecteur de codes-barres des cartes : '1' / '0'
//   phone_entry_enabled / phone_base_url  saisie des tables sur téléphone
@Injectable({ providedIn: 'root' })
export class AppSettings {
  private api = inject(ApiService);

  readonly values = signal<Settings>({});
  readonly loaded = signal(false);

  readonly pcnEnabled = computed(() => this.values().pcn_enabled === '1');
  readonly barcodeEnabled = computed(() => this.values().barcode_enabled === '1');
  // Saisie des tables sur téléphone (migration 015) et adresse du PC vue
  // des téléphones. Sans réglage : l'adresse de cette page si elle n'est
  // pas « localhost », sinon celle du point d'accès mobile de Windows.
  readonly phoneEntryEnabled = computed(() => this.values().phone_entry_enabled === '1');
  readonly phoneBaseUrl = computed(() => {
    const v = (this.values().phone_base_url ?? '').trim().replace(/\/+$/, '');
    if (v) return /^https?:\/\//.test(v) ? v : 'http://' + v;
    const o = window.location.origin;
    if (!/\/\/(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(o)) return o;
    return `http://192.168.137.1:${window.location.port || '3000'}`;
  });
  readonly seasonStartMonth = computed(() => {
    const m = Number(this.values().season_start_month);
    return m >= 1 && m <= 12 ? m : 9;
  });
  // Saison en cours, désignée par son année de début (comme le serveur).
  readonly currentSeason = computed(() => {
    const now = new Date();
    return now.getMonth() + 1 >= this.seasonStartMonth() ? now.getFullYear() : now.getFullYear() - 1;
  });

  // « 2026-2027 », ou « 2026 » quand la saison suit l'année civile.
  seasonLabel(year: number): string {
    return this.seasonStartMonth() === 1 ? String(year) : `${year}-${year + 1}`;
  }

  readonly clubId = computed<number | null>(() => {
    const id = Number(this.values().default_club_id);
    return id > 0 ? id : null;
  });

  constructor() {
    this.reload();
  }

  reload(): void {
    this.api.settings().subscribe({
      next: (s) => {
        this.values.set(s ?? {});
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true),
    });
  }
}
