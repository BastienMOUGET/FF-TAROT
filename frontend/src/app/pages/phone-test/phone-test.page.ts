import { Component } from '@angular/core';

import { environment } from '../../../environments/environment';

// Page publique de test du réseau (QR code « Test » de l'Administration et
// de l'affichette Wi-Fi) : elle s'affiche si le téléphone joint bien le PC.
// Le QR code de test visait la Notice, réservée aux personnes connectées :
// le téléphone tombait sur la page de connexion (retour du 2026-12-15).
@Component({
  selector: 'app-phone-test',
  template: `
    <div class="wrap">
      <div class="ok">✓</div>
      <h1>Ce téléphone joint bien le PC</h1>
      <p>
        Le Wi-Fi est le bon : la saisie des résultats sur téléphone
        fonctionnera. Scannez maintenant le QR code « Saisie » de votre
        feuille de marque.
      </p>
      <p class="muted">PABB90 v{{ version }}</p>
    </div>
  `,
  styles: `
    :host { display: block; min-height: 100vh; background: #f3f5f9; }
    .wrap { max-width: 460px; margin: 0 auto; padding: 48px 20px; text-align: center; font-family: system-ui, 'Segoe UI', Roboto, Arial, sans-serif; color: #1c2333; }
    .ok { width: 84px; height: 84px; margin: 0 auto 18px; border-radius: 50%; background: #2e7d32; color: #fff; font-size: 52px; line-height: 84px; font-weight: 700; }
    h1 { font-size: 1.4em; margin: 0 0 12px; }
    p { font-size: 1.05em; line-height: 1.45; }
    .muted { color: #6b7487; font-size: 0.85em; margin-top: 28px; }
  `,
})
export class PhoneTestPage {
  protected version = environment.appVersion;
}
