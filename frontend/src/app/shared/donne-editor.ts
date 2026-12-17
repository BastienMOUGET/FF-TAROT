import { Component, computed, input, output, signal } from '@angular/core';

import { CONTRACT_LABEL, Contract, Handful, Side, Slam, TARGET } from './tarot-score';
import { DonneRow, SEATS, Seat, annoncesSummary, donneDeal, donneMissing, donneResult, donneScore, signed } from './donne';

export interface DonnePlayer {
  seat: Seat;
  name: string;
  relais?: boolean; // le Relais (table de 3) ne prend pas
}

// Saisie d'une donne au téléphone, dans l'ordre où elle se joue : A preneur,
// B contrat et bouts, C points (réalisés, ou fait de / chuté de), D annonces
// (volet fermé par défaut), E résultat et points de chaque joueur.
// `detailed` faux : saisie du seul résultat noté sur la feuille de marque.
// Partagé par le marqueur autonome et la saisie des tables en tournoi.
@Component({
  selector: 'app-donne-editor',
  template: `
    <div class="lbl">A · Preneur</div>
    <div class="g4">
      @for (p of players(); track p.seat) {
        <button type="button" class="tk" [class.on]="row().taker === p.seat" [attr.data-seat]="p.seat"
                [disabled]="readonly() || p.relais" (click)="set({ taker: p.seat })">
          <b>{{ p.seat }}</b><small>{{ p.relais ? 'Relais' : p.name }}</small>
        </button>
      }
    </div>

    @if (detailed() && row().mode !== 'result') {
      <div class="lbl">B · Contrat</div>
      <div class="g4">
        @for (c of contracts; track c) {
          <button type="button" class="ch" [class.on]="row().contract === c" [disabled]="readonly()" (click)="set({ contract: c })">{{ label[c] }}</button>
        }
      </div>
      <div class="lbl">Bouts du preneur
        @if (row().oudlers !== null) { <span class="hint">— {{ target[row().oudlers!] }} points à faire</span> }
        @else if (row().mode === 'gap') { <span class="opt">(facultatif en « fait de / chuté de »)</span> }
      </div>
      <div class="g4">
        @for (b of [0, 1, 2, 3]; track b) {
          <button type="button" class="ch" [class.on]="row().oudlers === b" [disabled]="readonly()" (click)="set({ oudlers: b })">{{ b }}</button>
        }
      </div>
      <div class="lbl">C · Points</div>
      <div class="seg">
        <button type="button" [class.on]="row().mode === 'points'" [disabled]="readonly()" (click)="set({ mode: 'points' })">Points du preneur</button>
        <button type="button" [class.on]="row().mode === 'gap'" [disabled]="readonly()" (click)="set({ mode: 'gap' })">Fait de / Chuté de</button>
      </div>
      @if (row().mode === 'points') {
        <input class="num" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="points réalisés (0 à 91)"
               [value]="row().points" [disabled]="readonly()" (input)="set({ points: digits($any($event.target).value) })" />
      } @else {
        <div class="line">
          <div class="seg fc">
            <button type="button" [class.on]="row().gapMade" [disabled]="readonly()" (click)="set({ gapMade: true })">Fait de</button>
            <button type="button" [class.on]="!row().gapMade" [class.ko]="!row().gapMade" [disabled]="readonly()" (click)="set({ gapMade: false })">Chuté de</button>
          </div>
          <input class="num" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="écart"
                 [value]="row().gap" [disabled]="readonly()" (input)="set({ gap: digits($any($event.target).value) })" />
        </div>
      }
      <button type="button" class="ann" (click)="annOpen.set(!annOpen())">
        <span>D · Annonces</span><span class="sum">{{ summary() }}</span><span>{{ annOpen() ? '▾' : '▸' }}</span>
      </button>
      @if (annOpen()) {
        <div class="box">
          <div class="lbl">Petit au bout</div>
          <div class="g3">
            @for (o of sides; track o[0]) {
              <button type="button" class="ch" [class.on]="row().petitAuBout === o[0]" [disabled]="readonly()" (click)="set({ petitAuBout: o[0] })">{{ o[1] }}</button>
            }
          </div>
          <div class="lbl">Poignée de l'attaque</div>
          <div class="g4">
            @for (h of handfuls; track h[0]) {
              <button type="button" class="ch" [class.on]="row().handfulAttack === h[0]" [disabled]="readonly()" (click)="set({ handfulAttack: h[0] })">{{ h[1] }}@if (cards()[h[0]]; as n) {<small>{{ n }} atouts</small>}</button>
            }
          </div>
          <div class="lbl">Poignée de la défense</div>
          <div class="g4">
            @for (h of handfuls; track h[0]) {
              <button type="button" class="ch" [class.on]="row().handfulDefense === h[0]" [disabled]="readonly()" (click)="set({ handfulDefense: h[0] })">{{ h[1] }}@if (cards()[h[0]]; as n) {<small>{{ n }} atouts</small>}</button>
            }
          </div>
          <div class="lbl">Chelem</div>
          <select class="sel" [disabled]="readonly()" (change)="set({ slam: $any($event.target).value })">
            @for (s of slams; track s[0]) {
              <option [value]="s[0]" [selected]="row().slam === s[0]">{{ s[1] }}</option>
            }
          </select>
        </div>
      }
    } @else {
      <div class="lbl">Résultat de la donne pour le preneur</div>
      <div class="line">
        <div class="seg fc">
          <button type="button" [class.on]="row().resultMade" [disabled]="readonly()" (click)="set({ resultMade: true })">Fait</button>
          <button type="button" [class.on]="!row().resultMade" [class.ko]="!row().resultMade" [disabled]="readonly()" (click)="set({ resultMade: false })">Chuté</button>
        </div>
        <input class="num" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="points"
               [value]="row().resultValue" [disabled]="readonly()" (input)="set({ resultValue: digits($any($event.target).value) })" />
      </div>
      @if (detailed() && !readonly()) {
        <button type="button" class="lnk" (click)="set({ mode: 'points' })">Saisir le détail (contrat, bouts, points)</button>
      }
    }

    @if (result() !== null) {
      <div class="res" [class.ko]="result()! < 0">
        @if (deal(); as d) {
          <div>Contrat <b>{{ d.made ? 'fait' : 'chuté' }} de {{ d.gap }}</b> — résultat <b>{{ signed(d.result) }}</b></div>
          <small>{{ d.detail }}</small>
        } @else {
          <div>Résultat <b>{{ signed(result()!) }}</b></div>
        }
      </div>
      <div class="pts">
        @for (s of seats; track s) {
          <span [class.neg]="score(s) < 0"><b>{{ s }}</b> {{ signed(score(s)) }}</span>
        }
      </div>
    } @else if (!readonly()) {
      <p class="miss">E · Résultat : {{ missing() }}</p>
    }
  `,
  styles: `
    :host { display: block; }
    .lbl { font-size: .82em; color: #5b6478; margin: 10px 0 4px; }
    .hint { color: #1565c0; font-weight: 600; }
    .g4, .g3 { display: grid; gap: 6px; grid-template-columns: repeat(4, 1fr); }
    .g3 { grid-template-columns: repeat(3, 1fr); }
    button { font: inherit; color: inherit; cursor: pointer; }
    button:disabled { opacity: .45; cursor: default; }
    .tk, .ch { border: 1px solid #cfd6e4; border-radius: 8px; background: #fff; padding: 9px 2px; font-size: .92em; }
    .tk { display: flex; flex-direction: column; align-items: center; }
    .tk small, .ch small { display: block; font-size: .72em; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tk.on { border-color: transparent; font-weight: 700; }
    .tk[data-seat='N'].on { background: #ffb74d; color: #4e342e; }
    .tk[data-seat='S'].on { background: #4fc3f7; color: #01579b; }
    .tk[data-seat='E'].on { background: #ff8a65; color: #4e342e; }
    .tk[data-seat='O'].on { background: #aed581; color: #33691e; }
    .ch.on { background: #1565c0; color: #fff; border-color: #1565c0; font-weight: 700; }
    .seg { display: flex; border: 1px solid #cfd6e4; border-radius: 8px; overflow: hidden; background: #fff; }
    .seg button { flex: 1; border: none; background: #fff; padding: 9px 6px; font-size: .9em; }
    .seg button.on { background: #1565c0; color: #fff; font-weight: 700; }
    .seg.fc { flex: none; }
    .seg.fc button { padding: 0 12px; white-space: nowrap; }
    .seg.fc button.on { background: #2e7d32; }
    .seg.fc button.on.ko { background: #c62828; }
    .line { display: flex; gap: 8px; margin-top: 8px; }
    .num, .sel { width: 100%; box-sizing: border-box; padding: 9px 12px; border: 1px solid #cfd6e4; border-radius: 8px; background: #fff; font: inherit; }
    .num { font-size: 1.3em; text-align: right; flex: 1; min-width: 0; }
    .seg + .num { margin-top: 8px; }
    .ann { display: flex; gap: 8px; align-items: center; width: 100%; margin-top: 12px; padding: 10px 12px; border: 1px solid #d6deeb; border-radius: 8px; background: #f7f9fc; text-align: left; font-weight: 600; }
    .sum { flex: 1; font-weight: 400; color: #5b6478; font-size: .85em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .box { margin-top: 8px; padding: 4px 10px 10px; border-radius: 8px; background: #f3f6fb; border: 1px solid #d6deeb; }
    .lnk { background: none; border: none; color: #1565c0; padding: 8px 0 0; }
    .res { margin-top: 12px; padding: 10px 12px; border-radius: 8px; background: #e8f5e9; color: #1b5e20; }
    .res.ko { background: #ffebee; color: #b71c1c; }
    .res small { display: block; color: #5b6478; font-size: .8em; margin-top: 2px; }
    .pts { display: flex; justify-content: space-between; margin-top: 8px; font-variant-numeric: tabular-nums; }
    .neg { color: #c62828; }
    /* Ce qui manque pour calculer : bien visible (on croyait la saisie
       finie sans voir que le calcul attendait encore une information). */
    .miss { color: #8a4b00; background: #fff3e0; font-weight: 600; font-size: .9em; margin: 10px 0 0; padding: 8px 10px; border-radius: 8px; }
    .opt { color: #6b7487; font-weight: 400; }
  `,
})
export class DonneEditor {
  row = input.required<DonneRow>();
  players = input.required<DonnePlayer[]>();
  detailed = input(true);
  readonly = input(false);
  rowChange = output<Partial<DonneRow>>();

  readonly seats = SEATS;
  readonly signed = signed;
  readonly target = TARGET;
  readonly label = CONTRACT_LABEL;
  readonly contracts: Contract[] = ['prise', 'garde', 'garde_sans', 'garde_contre'];
  readonly sides: [Side, string][] = [['none', 'Aucun'], ['attack', 'Attaque'], ['defense', 'Défense']];
  readonly handfuls: [Handful, string][] = [['none', 'Aucune'], ['simple', 'Simple'], ['double', 'Double'], ['triple', 'Triple']];
  readonly slams: [Slam, string][] = [
    ['none', 'Aucun'],
    ['announced_made', 'Annoncé et réalisé (+400)'],
    ['unannounced_made', 'Non annoncé, réalisé (+200)'],
    ['announced_failed', 'Annoncé, non réalisé (−200)'],
    ['defense', 'Réalisé par la défense (+200 par défenseur)'],
  ];

  annOpen = signal(false);
  result = computed(() => donneResult(this.row()));
  deal = computed(() => donneDeal(this.row()));
  summary = computed(() => annoncesSummary(this.row()));
  missing = computed(() => donneMissing(this.row()));
  // Poignées : 10/13/15 atouts à 4 ; 13/15/18 sur une table de 3 avec Relais.
  cards = computed<Record<Handful, number>>(() =>
    this.players().some((p) => p.relais) ? { none: 0, simple: 13, double: 15, triple: 18 } : { none: 0, simple: 10, double: 13, triple: 15 }
  );

  score(s: Seat): number {
    return donneScore(this.row(), s);
  }
  digits(v: string): string {
    return v.replace(/\D/g, '');
  }
  set(p: Partial<DonneRow>): void {
    this.rowChange.emit(p);
  }
}
