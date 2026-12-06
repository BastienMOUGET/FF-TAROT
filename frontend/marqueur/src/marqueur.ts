import { Component, computed, signal } from '@angular/core';

import { CONTRACT_LABEL, Contract } from '../../src/app/shared/tarot-score';
import {
  DonneRow, SEATS, Seat, donneComplete, donneResult, donneScore, donneSummary, emptyDonne, signed, takerPoints,
} from '../../src/app/shared/donne';
import { DonneEditor, DonnePlayer } from '../../src/app/shared/donne-editor';

// Marqueur de tarot autonome : tarot à 4, ou à 3 avec un Relais fixe en
// Nord (comme au club : le Relais marque des points mais ne prend pas).
// Aucune connexion, aucun compte : les parties sont gardées dans le
// téléphone (localStorage) et se partagent à la demande. Même saisie de
// donne (A à E) et même calcul que la saisie des tables de PABB90
// (src/app/shared/donne-editor.ts, donne.ts, tarot-score.ts).
// Une donne terminée se replie ; « Modifier » la rouvre pour correction.

const STORE = 'marqueur-tarot-v2';

interface Game {
  id: string;
  created: string; // ISO
  title: string;
  relais: boolean; // table de 3 : Relais fixe en Nord
  names: Record<Seat, string>;
  rows: DonneRow[];
  finished: boolean;
}
type View = 'home' | 'setup' | 'game' | 'summary';

function nowTitle(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `Partie du ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} à ${p(d.getHours())}h${p(d.getMinutes())}`;
}

@Component({
  selector: 'mq-root',
  imports: [DonneEditor],
  template: `
    <div class="wrap">
      @switch (view()) {
        @case ('home') {
          <header class="brand">
            <img src="icon.svg" alt="" />
            <div>
              <h1>Marqueur de tarot</h1>
              <p class="sub">Barème FFT · tarot à 4, ou à 3 avec Relais</p>
            </div>
          </header>
          <button type="button" class="primary" (click)="newGame()">Nouvelle partie</button>
          @if (games().length > 0) {
            <h2>Parties enregistrées</h2>
            @for (g of games(); track g.id) {
              <div class="card game-card">
                <button type="button" class="game-open" (click)="open(g.id)">
                  <b>{{ g.title }}</b>
                  <span class="muted">{{ playerNames(g) }} · {{ doneCount(g) }} donne{{ doneCount(g) > 1 ? 's' : '' }}{{ g.finished ? ' · terminée' : '' }}</span>
                </button>
                <button type="button" class="link danger" (click)="remove(g)">Supprimer</button>
              </div>
            }
          } @else {
            <p class="muted">Aucune partie enregistrée. Les parties restent dans ce téléphone.</p>
          }
          <p class="foot">
            Fonctionne sans connexion une fois ajouté à l'écran d'accueil.
            Développé par Bastien MOUGET avec le club Petit Au Bout Belfortain.
          </p>
        }

        @case ('setup') {
          <h1>Nouvelle partie</h1>
          <label class="label" for="title">Nom de la partie</label>
          <input id="title" class="field" [value]="setupTitle()" (input)="setupTitle.set($any($event.target).value)" />
          <div class="label">Joueurs</div>
          <div class="toggle wide">
            <button type="button" [class.on]="!setupRelais()" (click)="setupRelais.set(false)">4 joueurs</button>
            <button type="button" [class.on]="setupRelais()" (click)="setupRelais.set(true)">3 joueurs + Relais</button>
          </div>
          @for (s of seats; track s) {
            <div class="name-row">
              <span class="seat" [attr.data-seat]="s">{{ s }}</span>
              @if (s === 'N' && setupRelais()) {
                <span class="muted">Relais (ne prend pas, marque ses points)</span>
              } @else {
                <input class="field" [placeholder]="'Joueur ' + s" [value]="setupNames()[s]"
                       (input)="setName(s, $any($event.target).value)" />
              }
            </div>
          }
          <button type="button" class="primary" [disabled]="!setupOk()" (click)="start()">Commencer</button>
          <button type="button" class="link" (click)="view.set('home')">Annuler</button>
        }

        @case ('game') {
          @if (game(); as g) {
            <header class="top">
              <button type="button" class="link" (click)="view.set('home')">‹ Parties</button>
              <h1>{{ g.title }}</h1>
            </header>
            <div class="card players">
              @for (s of seats; track s) {
                <div class="player">
                  <span class="seat" [attr.data-seat]="s">{{ s }}</span>
                  <span class="pname">{{ g.names[s] }}</span>
                  <span class="ptot" [class.neg]="totals()[s] < 0">{{ signed(totals()[s]) }}</span>
                </div>
              }
            </div>

            @for (r of g.rows; track $index; let i = $index) {
              <section class="card donne" [class.done]="isComplete(r)">
                @if (openIndex() === i || !isComplete(r)) {
                  <div class="dh">
                    <span>Donne {{ i + 1 }}</span>
                    <span>
                      @if (isComplete(r) && i !== g.rows.length - 1) {
                        <button type="button" class="link" (click)="openIndex.set(null)">Fermer</button>
                      }
                      @if (i === g.rows.length - 1 && g.rows.length > 1) {
                        <button type="button" class="link danger" (click)="removeLast()">Supprimer</button>
                      }
                    </span>
                  </div>
                  <app-donne-editor [row]="r" [players]="players()" (rowChange)="patch(i, $event)" />
                } @else {
                  <!-- Donne terminée, repliée : « Modifier » la rouvre. -->
                  <div class="folded">
                    <div class="fold-head">
                      <b>Donne {{ i + 1 }}</b>
                      <span class="fold-sum">{{ takerName(g, r) }} · {{ summary(r) }}</span>
                      <button type="button" class="link" (click)="openIndex.set(i)">Modifier</button>
                    </div>
                    <div class="pts small">
                      @for (s of seats; track s) {
                        <span [class.neg]="score(r, s) < 0"><b>{{ s }}</b> {{ signed(score(r, s)) }}</span>
                      }
                    </div>
                  </div>
                }
              </section>
            }

            <button type="button" class="secondary" [disabled]="!lastComplete()" (click)="addRow()">+ Donne suivante</button>
            <button type="button" class="primary" [disabled]="doneCount(g) === 0" (click)="finish()">Fin de partie et classement</button>
            <p class="muted center">Chaque donne est enregistrée dans ce téléphone.</p>
          }
        }

        @case ('summary') {
          @if (game(); as g) {
            <header class="top">
              <button type="button" class="link" (click)="view.set('home')">‹ Parties</button>
              <h1>{{ g.title }}</h1>
            </header>
            <div class="card">
              <h2 class="m0">Classement</h2>
              @for (e of ranking(); track e.seat) {
                <div class="player">
                  <span class="place">{{ e.place }}</span>
                  <span class="pname">{{ e.name }}</span>
                  <span class="ptot" [class.neg]="e.total < 0">{{ signed(e.total) }}</span>
                </div>
              }
              <p class="muted">{{ doneCount(g) }} donne{{ doneCount(g) > 1 ? 's' : '' }} · {{ g.relais ? '3 joueurs + Relais' : '4 joueurs' }}</p>
            </div>
            <button type="button" class="primary" (click)="share()">Partager le résultat</button>
            <button type="button" class="secondary" (click)="downloadCsv()">Télécharger le détail (CSV)</button>
            <button type="button" class="link" (click)="resume()">Reprendre la saisie ou corriger une donne</button>
            @if (shareMsg()) { <p class="muted center">{{ shareMsg() }}</p> }
          }
        }
      }
    </div>
  `,
})
export class Marqueur {
  readonly seats = SEATS;
  readonly signed = signed;
  readonly score = donneScore;
  readonly isComplete = donneComplete;
  readonly summary = donneSummary;

  view = signal<View>('home');
  games = signal<Game[]>(this.load());
  currentId = signal<string | null>(null);
  game = computed(() => this.games().find((g) => g.id === this.currentId()) ?? null);
  // Donne ouverte (les autres, terminées, sont repliées). La dernière est
  // ouverte par défaut.
  openIndex = signal<number | null>(null);

  // Nouvelle partie
  setupTitle = signal('');
  setupRelais = signal(false);
  setupNames = signal<Record<Seat, string>>({ N: '', S: '', E: '', O: '' });
  setupOk = computed(() => SEATS.every((s) => (s === 'N' && this.setupRelais()) || this.setupNames()[s].trim() !== ''));

  players = computed<DonnePlayer[]>(() => {
    const g = this.game();
    return SEATS.map((s) => ({ seat: s, name: g?.names[s] ?? s, relais: !!g?.relais && s === 'N' }));
  });

  shareMsg = signal('');

  totals = computed(() => {
    const t: Record<Seat, number> = { N: 0, S: 0, E: 0, O: 0 };
    for (const r of this.game()?.rows ?? []) for (const s of SEATS) t[s] += donneScore(r, s);
    return t;
  });
  lastComplete = computed(() => {
    const rows = this.game()?.rows ?? [];
    return rows.length > 0 && donneComplete(rows[rows.length - 1]);
  });
  // Classement : ex aequo à la même place.
  ranking = computed(() => {
    const g = this.game();
    if (!g) return [];
    const list = SEATS.map((s) => ({ seat: s, name: g.names[s], total: this.totals()[s] })).sort((a, b) => b.total - a.total);
    return list.map((e, i) => ({ ...e, place: i > 0 && list[i - 1].total === e.total ? list.findIndex((x) => x.total === e.total) + 1 : i + 1 }));
  });

  takerName(g: Game, r: DonneRow): string {
    return r.taker ? g.names[r.taker] : '';
  }
  playerNames(g: Game): string {
    return SEATS.filter((s) => !(g.relais && s === 'N')).map((s) => g.names[s]).join(', ');
  }
  doneCount(g: Game): number {
    return g.rows.filter(donneComplete).length;
  }

  // ---------- parties
  newGame(): void {
    const last = this.games()[0];
    this.setupTitle.set(nowTitle());
    this.setupRelais.set(last?.relais ?? false);
    // Mêmes joueurs que la dernière partie : on les corrige au besoin.
    this.setupNames.set(last ? { ...last.names, N: last.relais ? '' : last.names.N } : { N: '', S: '', E: '', O: '' });
    this.view.set('setup');
  }
  setName(s: Seat, v: string): void {
    this.setupNames.update((n) => ({ ...n, [s]: v }));
  }
  start(): void {
    const names = { ...this.setupNames() };
    for (const s of SEATS) names[s] = names[s].trim();
    if (this.setupRelais()) names.N = 'Relais';
    const g: Game = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      created: new Date().toISOString(),
      title: this.setupTitle().trim() || nowTitle(),
      relais: this.setupRelais(),
      names,
      rows: [emptyDonne()],
      finished: false,
    };
    this.games.update((list) => [g, ...list]);
    this.save();
    this.currentId.set(g.id);
    this.openIndex.set(0);
    this.view.set('game');
  }
  open(id: string): void {
    this.currentId.set(id);
    this.shareMsg.set('');
    // La donne en cours (la dernière, si elle est à compléter) reste ouverte.
    const rows = this.game()?.rows ?? [];
    this.openIndex.set(rows.length > 0 && !donneComplete(rows[rows.length - 1]) ? rows.length - 1 : null);
    this.view.set(this.game()?.finished ? 'summary' : 'game');
  }
  remove(g: Game): void {
    if (!confirm(`Supprimer « ${g.title} » ? Elle sera effacée de ce téléphone.`)) return;
    this.games.update((list) => list.filter((x) => x.id !== g.id));
    this.save();
  }
  finish(): void {
    this.update((g) => ({ ...g, finished: true, rows: g.rows.filter(donneComplete) }));
    this.shareMsg.set('');
    this.openIndex.set(null);
    this.view.set('summary');
  }
  // Reprise : toutes les donnes repliées, une nouvelle donne ouverte ; on
  // corrige n'importe quelle donne avec « Modifier ».
  resume(): void {
    this.update((g) => ({ ...g, finished: false, rows: [...g.rows, emptyDonne()] }));
    this.openIndex.set((this.game()?.rows.length ?? 1) - 1);
    this.view.set('game');
  }

  // ---------- donnes
  patch(i: number, p: Partial<DonneRow>): void {
    this.update((g) => ({ ...g, rows: g.rows.map((r, k) => (k === i ? { ...r, ...p } : r)) }));
  }
  addRow(): void {
    this.update((g) => ({ ...g, rows: [...g.rows, emptyDonne()] }));
    this.openIndex.set((this.game()?.rows.length ?? 1) - 1);
  }
  removeLast(): void {
    if (!confirm('Supprimer la dernière donne ?')) return;
    this.update((g) => ({ ...g, rows: g.rows.slice(0, -1) }));
    this.openIndex.set(null);
  }

  // ---------- partage
  private shareText(): string {
    const g = this.game()!;
    const lines = [g.title, ''];
    for (const e of this.ranking()) lines.push(`${e.place}. ${e.name} ${signed(e.total)}`);
    lines.push('', `${this.doneCount(g)} donnes · ${g.relais ? '3 joueurs + Relais' : '4 joueurs'} · barème FFT`);
    return lines.join('\n');
  }
  async share(): Promise<void> {
    const text = this.shareText();
    try {
      if (navigator.share) {
        await navigator.share({ title: this.game()!.title, text });
        this.shareMsg.set('');
        return;
      }
    } catch {
      return; // partage annulé
    }
    try {
      await navigator.clipboard.writeText(text);
      this.shareMsg.set('Résultat copié : collez-le dans un message.');
    } catch {
      this.shareMsg.set(text);
    }
  }
  downloadCsv(): void {
    const g = this.game()!;
    const head = ['Donne', 'Preneur', 'Contrat', 'Bouts', 'Points du preneur', 'Résultat', ...SEATS.map((s) => `${s} ${g.names[s]}`)];
    const rows = g.rows.filter(donneComplete).map((r, k) => [
      String(k + 1),
      g.names[r.taker as Seat],
      r.contract ? CONTRACT_LABEL[r.contract as Contract] : '',
      r.oudlers === null ? '' : String(r.oudlers),
      String(takerPoints(r) ?? ''),
      signed(donneResult(r)!),
      ...SEATS.map((s) => String(donneScore(r, s))),
    ]);
    rows.push(['Total', '', '', '', '', '', ...SEATS.map((s) => String(this.totals()[s]))]);
    const csv = '﻿' + [head, ...rows].map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `${g.title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'partie'}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- stockage (dans le téléphone)
  private update(fn: (g: Game) => Game): void {
    const id = this.currentId();
    this.games.update((list) => list.map((g) => (g.id === id ? fn(g) : g)));
    this.save();
  }
  private load(): Game[] {
    try {
      const v = localStorage.getItem(STORE);
      const games = v ? (JSON.parse(v) as Game[]) : [];
      // Donnes enregistrées par une version précédente : champs complétés.
      return games.map((g) => ({ ...g, rows: g.rows.map((r) => ({ ...emptyDonne(), ...r })) }));
    } catch {
      return [];
    }
  }
  private save(): void {
    try {
      localStorage.setItem(STORE, JSON.stringify(this.games()));
    } catch {
      /* stockage indisponible (navigation privée) : la partie reste à l'écran */
    }
  }
}
