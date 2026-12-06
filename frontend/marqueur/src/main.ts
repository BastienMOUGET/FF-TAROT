import { bootstrapApplication } from '@angular/platform-browser';
import { provideZonelessChangeDetection } from '@angular/core';

import { Marqueur } from './marqueur';

bootstrapApplication(Marqueur, { providers: [provideZonelessChangeDetection()] }).catch((err) => console.error(err));

// Hors connexion : le service worker garde l'application en cache après la
// première ouverture. Les navigateurs ne l'acceptent qu'en HTTPS (ou sur
// localhost) : sur une adresse locale en http, l'application fonctionne
// mais demande le réseau pour s'ouvrir.
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => {
    /* sans cache hors connexion : rien de bloquant */
  });
}
