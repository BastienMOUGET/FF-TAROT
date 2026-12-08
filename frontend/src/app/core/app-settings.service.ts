import { Injectable, computed, inject, signal } from '@angular/core';

import { ApiService } from './api.service';
import { Settings } from './api.types';

// Paramètres globaux de l'installation (Administration → Paramètres), lus
// une fois et partagés par tous les écrans.
//   pcn_enabled      option « Calcul des PCN » (migration 013) : '1' / '0'
//   default_club_id  club utilisateur : un seul club par installation ; il
//                    est attribué d'office aux nouveaux Challenges et tournois
//   season_start_month  début de la saison d'adhésion (1–12, 9 par défaut)
//   seasons          saisons d'adhésion ouvertes (« 2026,2027 »)
//   barcode_enabled  lecteur de codes-barres des cartes : '1' / '0'
//   phone_entry_enabled / phone_base_url  saisie des tables sur téléphone
@Injectable({ providedIn: 'root' })
export class AppSettings {
  private api = inject(ApiService);

  readonly values = signal<Settings>({});
  readonly loaded = signal(false);

  readonly pcnEnabled = computed(() => this.values().pcn_enabled === '1');
  readonly barcodeEnabled = computed(() => this.values().barcode_enabled === '1');
  // Coordonnées des joueurs (migration 017) : e-mail, portable, fixe.
  readonly contactsEnabled = computed(() => this.values().player_contacts_enabled === '1');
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
  // QR code Wi-Fi (format standard « WIFI: ») : scanné par l'appareil photo,
  // Android et iPhone proposent de rejoindre le réseau de la salle.
  readonly wifiSsid = computed(() => (this.values().wifi_ssid ?? '').trim());
  readonly wifiQr = computed<string | null>(() => {
    const ssid = this.wifiSsid();
    if (!ssid) return null;
    // Caractères réservés du format : \ ; , : " (précédés d'une barre oblique inverse).
    const esc = (v: string) => v.replace(/([\\;,:"])/g, '\\$1');
    const sec = this.values().wifi_security || 'WPA';
    const pwd = this.values().wifi_password ?? '';
    return sec === 'nopass' ? `WIFI:T:nopass;S:${esc(ssid)};;` : `WIFI:T:${sec};S:${esc(ssid)};P:${esc(pwd)};;`;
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

  // Saisons d'adhésion ouvertes (paramètre « seasons » : années de début,
  // « 2026,2027 »), créées au fil du temps dans Paramètres. La saison en
  // cours en fait toujours partie. Absent : la saison en cours seule.
  readonly openSeasons = computed(() => {
    const set = new Set(
      (this.values().seasons ?? '')
        .split(',')
        .map((x) => Number(x.trim()))
        .filter((y) => Number.isInteger(y) && y >= 1900 && y <= 2200)
    );
    set.add(this.currentSeason());
    return [...set].sort((a, b) => b - a);
  });

  // Saisons ouvertes, plus celles déjà utilisées (adhésions enregistrées) :
  // une saison qui porte des adhésions reste toujours visible.
  seasonsWith(used: Iterable<number>): number[] {
    return [...new Set([...this.openSeasons(), ...used])].sort((a, b) => b - a);
  }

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
