import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { AppSettings } from '../../core/app-settings.service';
import { QrCode } from '../../shared/qr-code';

// Affichette A4 à poser sur les tables ou au mur : 1 rejoindre le Wi-Fi de
// la salle (QR code Wi-Fi), 2 vérifier que le téléphone joint le PC, 3
// scanner le QR code « Saisie » de sa feuille de marque.
@Component({
  selector: 'app-wifi-poster',
  imports: [RouterLink, MatButtonModule, MatIconModule, QrCode],
  template: `
    <div class="bar no-print">
      <a class="back" routerLink="/admin"><mat-icon>arrow_back</mat-icon> Administration</a>
      <span class="spacer"></span>
      <button mat-flat-button color="primary" (click)="print()" [disabled]="!settings.wifiQr()">
        <mat-icon>print</mat-icon> Imprimer
      </button>
    </div>

    @if (settings.wifiQr(); as wifi) {
      <section class="poster">
        <h1>Saisie des résultats sur téléphone</h1>
        <div class="step">
          <div class="num">1</div>
          <div class="body">
            <h2>Connectez-vous au Wi-Fi</h2>
            <p>Scannez ce code avec l'appareil photo, puis « Se connecter ».</p>
            <p class="net">Réseau : <b>{{ settings.wifiSsid() }}</b>
              @if (settings.values().wifi_security !== 'nopass' && settings.values().wifi_password) {
                <br />Mot de passe : <b>{{ settings.values().wifi_password }}</b>
              }
            </p>
          </div>
          <app-qr-code [value]="wifi" [size]="220" />
        </div>
        <div class="step">
          <div class="num">2</div>
          <div class="body">
            <h2>Vérifiez</h2>
            <p>Scannez ce code : « Ce téléphone joint bien le PC » doit s'afficher.</p>
          </div>
          <app-qr-code [value]="settings.phoneBaseUrl() + '/test-telephone'" [size]="160" />
        </div>
        <div class="step">
          <div class="num">3</div>
          <div class="body">
            <h2>Saisissez</h2>
            <p>
              Scannez le QR code « Saisie » de votre feuille de marque : la page
              de votre table s'ouvre. Les fois suivantes, cette seule étape
              suffit.
            </p>
          </div>
        </div>
      </section>
    } @else {
      <p class="empty">
        Indiquez d'abord le nom et le mot de passe du Wi-Fi de la salle dans
        Administration › Paramètres.
      </p>
    }
  `,
  styles: `
    .bar { display: flex; align-items: center; margin-bottom: 16px; }
    .back { display: inline-flex; align-items: center; gap: 4px; color: #1976d2; text-decoration: none; }
    .spacer { flex: 1; }
    .poster { max-width: 760px; margin: 0 auto; background: #fff; padding: 24px 32px; border-radius: 8px; }
    h1 { text-align: center; font-size: 26pt; margin: 0 0 24px; }
    .step { display: flex; align-items: center; gap: 22px; padding: 18px 0; border-top: 2px solid #e0e6f0; }
    .step:first-of-type { border-top: none; }
    .num { flex: none; width: 54px; height: 54px; border-radius: 50%; background: #1565c0; color: #fff; font-size: 26pt; font-weight: 700; display: flex; align-items: center; justify-content: center; }
    .body { flex: 1; }
    h2 { margin: 0 0 6px; font-size: 18pt; }
    p { margin: 4px 0; font-size: 13pt; }
    .net { margin-top: 10px; font-size: 14pt; }
    .empty { color: #5b6478; }
    @media print {
      @page { size: A4 portrait; margin: 12mm; }
      .poster { padding: 0; max-width: none; }
    }
  `,
})
export class WifiPosterPage {
  protected settings = inject(AppSettings);

  print(): void {
    window.print();
  }
}
