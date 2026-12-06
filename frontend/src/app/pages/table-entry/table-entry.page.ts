import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import { ApiService } from '../../core/api.service';
import { Seat, TableEntry, TableEntryHand } from '../../core/api.types';
import {
  CONTRACT_LABEL, Contract, DealInput, Handful, Side, Slam, computeDeal,
} from '../../shared/tarot-score';

const SEATS: Seat[] = ['N', 'S', 'E', 'O'];

// Une donne saisie au téléphone : le preneur et le résultat de la donne pour
// lui, tel qu'il est noté sur la feuille de marque (contrat fait ou chuté,
// valeur). Le preneur marque 3 fois ce résultat, chacun des trois autres son
// opposé : la somme fait toujours 0. `raw` = donne saisie autrement au PC
// (sans preneur), affichée telle quelle.
interface Row {
  taker: Seat | '';
  made: boolean;
  value: string;
  raw?: Record<Seat, number>;
}

// Saisie des résultats d'une table sur un téléphone (migration 015), ouverte
// par le QR code de la feuille de marque, sans compte. La feuille papier
// reste tenue en parallèle. Chaque donne est enregistrée au fil de l'eau ;
// sans réseau, le téléphone garde la saisie et la renvoie dès que possible.
// « Valider la table » transmet le résultat à l'organisateur, qui le
// confirme au PC.
@Component({
  selector: 'app-table-entry',
  template: `
    <div class="wrap">
      @if (error(); as e) {
        <p class="banner err">{{ e }}</p>
      }
      @if (entry(); as t) {
        <header>
          <div class="title">Table {{ t.table_number }} · Manche {{ t.round_number }}</div>
          <div class="sub">{{ t.tournament_name }} — {{ t.sub_label }}</div>
        </header>

        <div class="players">
          @for (s of t.seats; track s.seat) {
            <div class="player">
              <span class="seat" [attr.data-seat]="s.seat">{{ s.seat }}</span>
              <span class="pname">{{ s.is_relais ? 'Relais' : s.name + ' ' + s.firstname }}</span>
              <span class="ptot" [class.neg]="totals()[s.seat] < 0">{{ signed(totals()[s.seat]) }}</span>
            </div>
          }
        </div>

        @if (t.status === 'submitted') {
          <p class="banner info">
            Résultat transmis à l'organisateur, en attente de sa confirmation.
            Il ne se modifie plus ici : en cas d'erreur, prévenez-le.
          </p>
        } @else if (t.status === 'validated') {
          <p class="banner ok">Résultat confirmé et enregistré par l'organisateur. Merci !</p>
        }

        @for (r of rows(); track $index; let i = $index) {
          <section class="donne" [class.done]="complete(r)">
            <div class="dh">
              <span>Donne {{ i + 1 }}</span>
              @if (editable() && i === rows().length - 1 && rows().length > 1) {
                <button type="button" class="link" (click)="removeLast()">Supprimer</button>
              }
            </div>
            @if (r.raw) {
              <p class="muted">Donne saisie au PC.</p>
            } @else {
              <div class="label">Preneur</div>
              <div class="takers">
                @for (s of t.seats; track s.seat) {
                  <!-- Le Relais (table de 3) est un joueur virtuel : il ne prend
                       pas, il marque ses points comme un défenseur. -->
                  <button type="button" class="taker" [class.on]="r.taker === s.seat" [disabled]="!editable() || s.is_relais"
                          [attr.data-seat]="s.seat" (click)="setTaker(i, s.seat)">
                    <b>{{ s.seat }}</b><small>{{ s.is_relais ? 'Relais' : s.firstname }}</small>
                  </button>
                }
              </div>
              <div class="label">Résultat de la donne pour le preneur</div>
              <div class="result">
                <div class="toggle">
                  <button type="button" [class.on]="r.made" [disabled]="!editable()" (click)="setMade(i, true)">Fait</button>
                  <button type="button" [class.on]="!r.made" [class.chute]="!r.made" [disabled]="!editable()" (click)="setMade(i, false)">Chuté</button>
                </div>
                <input type="text" inputmode="numeric" pattern="[0-9]*" placeholder="points" [value]="r.value"
                       [disabled]="!editable()" (input)="setValue(i, $any($event.target).value)" />
              </div>
              <!-- Calculateur (option de l'Administration) : ouvert seulement
                   quand la table en a besoin ; il remplit le résultat. -->
              @if (editable() && t.calculator_enabled !== false) {
                @if (calcIndex() !== i) {
                  <button type="button" class="link calc-open" (click)="openCalc(i)">Calculer le résultat</button>
                } @else {
                  <div class="calc">
                    <div class="label">Contrat</div>
                    <div class="chips4">
                      @for (c of contracts; track c) {
                        <button type="button" [class.on]="calc().contract === c" (click)="setCalc({ contract: c })">{{ contractLabel[c] }}</button>
                      }
                    </div>
                    <div class="label">Bouts du preneur</div>
                    <div class="chips4">
                      @for (b of [0, 1, 2, 3]; track b) {
                        <button type="button" [class.on]="calc().oudlers === b" (click)="setCalc({ oudlers: $any(b) })">{{ b }}</button>
                      }
                    </div>
                    <div class="label">Points réalisés par le preneur (0 à 91)</div>
                    <input class="calc-points" type="text" inputmode="numeric" pattern="[0-9]*" [value]="calcPoints()"
                           (input)="setCalcPoints($any($event.target).value)" />
                    <div class="label">Petit au bout</div>
                    <div class="chips3">
                      @for (o of sides; track o[0]) {
                        <button type="button" [class.on]="calc().petitAuBout === o[0]" (click)="setCalc({ petitAuBout: o[0] })">{{ o[1] }}</button>
                      }
                    </div>
                    <div class="label">Poignée de l'attaque</div>
                    <div class="chips4">
                      @for (h of handfuls; track h[0]) {
                        <button type="button" [class.on]="calc().handfulAttack === h[0]" (click)="setCalc({ handfulAttack: h[0] })">{{ h[1] }}@if (handfulCards()[h[0]]; as n) {<small class="cards">{{ n }} atouts</small>}</button>
                      }
                    </div>
                    <div class="label">Poignée de la défense</div>
                    <div class="chips4">
                      @for (h of handfuls; track h[0]) {
                        <button type="button" [class.on]="calc().handfulDefense === h[0]" (click)="setCalc({ handfulDefense: h[0] })">{{ h[1] }}@if (handfulCards()[h[0]]; as n) {<small class="cards">{{ n }} atouts</small>}</button>
                      }
                    </div>
                    <div class="label">Chelem</div>
                    <select class="calc-slam" [value]="calc().slam" (change)="setCalc({ slam: $any($event.target).value })">
                      @for (s of slams; track s[0]) {
                        <option [value]="s[0]">{{ s[1] }}</option>
                      }
                    </select>
                    @if (calcResult(); as res) {
                      <div class="calc-res" [class.neg]="res.result < 0">
                        Contrat {{ res.made ? 'fait' : 'chuté' }} de {{ res.gap }} — résultat
                        <b>{{ signed(res.result) }}</b>
                        <small>{{ res.detail }}</small>
                      </div>
                    } @else {
                      <div class="calc-res muted">Indiquez les points réalisés.</div>
                    }
                    <div class="calc-actions">
                      <button type="button" class="link" (click)="calcIndex.set(null)">Fermer</button>
                      <button type="button" class="use" [disabled]="!calcResult()" (click)="useCalc(i)">Utiliser ce résultat</button>
                    </div>
                  </div>
                }
              }
            }
            @if (complete(r)) {
              <div class="pts">
                @for (s of seats; track s) {
                  <span [class.neg]="score(r, s) < 0"><b>{{ s }}</b> {{ signed(score(r, s)) }}</span>
                }
              </div>
            }
          </section>
        }

        @if (editable()) {
          <button type="button" class="add" [disabled]="!lastComplete()" (click)="addRow()">+ Donne suivante</button>
          <button type="button" class="validate" [disabled]="!canSubmit()" (click)="submit()">Valider la table</button>
          <p class="save" [class.warn]="saveState() !== 'saved'">
            @switch (saveState()) {
              @case ('saved') { ✓ Enregistré sur le PC }
              @case ('saving') { Enregistrement… }
              @case ('offline') { Pas de réseau : la saisie est gardée sur ce téléphone et sera envoyée dès que possible. }
              @default { {{ saveError() }} }
            }
          </p>
        }
      } @else if (!error()) {
        <p class="muted">Chargement…</p>
      }
    </div>
  `,
  styles: `
    :host { display: block; background: #f3f5f9; min-height: 100vh; }
    .wrap { max-width: 520px; margin: 0 auto; padding: 12px 12px 40px; font-size: 16px; color: #1c2333; }
    header { margin: 4px 0 12px; }
    .title { font-size: 1.35em; font-weight: 700; }
    .sub { color: #5b6478; font-size: 0.9em; }
    .players { background: #fff; border-radius: 10px; padding: 6px 10px; margin-bottom: 12px; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
    .player { display: flex; align-items: center; gap: 10px; padding: 6px 0; }
    .player + .player { border-top: 1px solid #eef0f4; }
    .pname { flex: 1; }
    .ptot { font-weight: 700; font-variant-numeric: tabular-nums; }
    .seat { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 6px; font-weight: 700; }
    [data-seat='N'] .seat, .seat[data-seat='N'], .taker[data-seat='N'].on { background: #ffb74d; color: #4e342e; }
    .seat[data-seat='S'], .taker[data-seat='S'].on { background: #4fc3f7; color: #01579b; }
    .seat[data-seat='E'], .taker[data-seat='E'].on { background: #ff8a65; color: #4e342e; }
    .seat[data-seat='O'], .taker[data-seat='O'].on { background: #aed581; color: #33691e; }
    .donne { background: #fff; border-radius: 10px; padding: 10px; margin-bottom: 10px; box-shadow: 0 1px 3px rgba(0,0,0,.08); border-left: 4px solid #cfd6e4; }
    .donne.done { border-left-color: #2e7d32; }
    .dh { display: flex; justify-content: space-between; font-weight: 700; margin-bottom: 6px; }
    .label { font-size: 0.82em; color: #5b6478; margin: 6px 0 4px; }
    .takers { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .taker { display: flex; flex-direction: column; align-items: center; padding: 8px 2px; border: 1px solid #cfd6e4; border-radius: 8px; background: #fff; font-size: 1em; }
    .taker small { font-size: 0.7em; color: inherit; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .taker.on { border-color: transparent; font-weight: 700; }
    .result { display: flex; gap: 8px; align-items: stretch; }
    .toggle { display: flex; border: 1px solid #cfd6e4; border-radius: 8px; overflow: hidden; }
    .toggle button { border: none; background: #fff; padding: 0 14px; font-size: 1em; }
    .toggle button.on { background: #2e7d32; color: #fff; font-weight: 700; }
    .toggle button.on.chute { background: #c62828; }
    .result input { flex: 1; min-width: 0; font-size: 1.3em; padding: 8px 10px; border: 1px solid #cfd6e4; border-radius: 8px; text-align: right; }
    .pts { display: flex; justify-content: space-between; margin-top: 8px; font-variant-numeric: tabular-nums; }
    .neg { color: #c62828; }
    .add, .validate { display: block; width: 100%; padding: 14px; font-size: 1.05em; border-radius: 10px; margin-top: 10px; border: 1px solid #1565c0; }
    .add { background: #fff; color: #1565c0; }
    .validate { background: #1565c0; color: #fff; font-weight: 700; }
    button:disabled { opacity: 0.45; }
    .link { background: none; border: none; color: #c62828; font-size: 0.9em; }
    .save { text-align: center; color: #2e7d32; font-size: 0.9em; margin-top: 10px; }
    .save.warn { color: #b26a00; }
    .banner { padding: 10px 12px; border-radius: 8px; margin: 0 0 12px; }
    .banner.info { background: #e3f2fd; color: #0d47a1; }
    .banner.ok { background: #e8f5e9; color: #1b5e20; }
    .banner.err { background: #ffebee; color: #b71c1c; }
    .muted { color: #5b6478; }
    .calc-open { color: #1565c0; padding: 8px 0 0; font-size: 0.95em; }
    .calc { margin-top: 10px; padding: 10px; border-radius: 8px; background: #f3f6fb; border: 1px solid #d6deeb; }
    .chips4, .chips3 { display: grid; gap: 6px; }
    .chips4 { grid-template-columns: repeat(4, 1fr); }
    .chips3 { grid-template-columns: repeat(3, 1fr); }
    .chips4 button, .chips3 button { padding: 9px 2px; border: 1px solid #cfd6e4; border-radius: 8px; background: #fff; font-size: 0.9em; }
    .chips4 button.on, .chips3 button.on { background: #1565c0; color: #fff; border-color: #1565c0; font-weight: 700; }
    .calc-points, .calc-slam { width: 100%; box-sizing: border-box; font-size: 1.1em; padding: 8px 10px; border: 1px solid #cfd6e4; border-radius: 8px; background: #fff; }
    .calc-res { margin-top: 10px; font-size: 1.05em; }
    .cards { display: block; font-size: 0.72em; opacity: 0.8; }
    .calc-res b { font-size: 1.2em; }
    .calc-res small { display: block; color: #5b6478; font-size: 0.8em; margin-top: 2px; }
    .calc-actions { display: flex; justify-content: space-between; align-items: center; margin-top: 10px; }
    .use { padding: 10px 14px; border-radius: 8px; border: none; background: #1565c0; color: #fff; font-weight: 700; font-size: 0.95em; }
  `,
})
export class TableEntryPage implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);

  readonly seats = SEATS;
  // Calculateur de donne (une donne à la fois).
  readonly contracts: Contract[] = ['prise', 'garde', 'garde_sans', 'garde_contre'];
  readonly contractLabel = CONTRACT_LABEL;
  readonly sides: [Side, string][] = [['none', 'Aucun'], ['attack', 'Attaque'], ['defense', 'Défense']];
  readonly handfuls: [Handful, string][] = [['none', 'Aucune'], ['simple', 'Simple'], ['double', 'Double'], ['triple', 'Triple']];
  readonly slams: [Slam, string][] = [
    ['none', 'Aucun'],
    ['announced_made', 'Annoncé et réalisé (+400)'],
    ['unannounced_made', 'Non annoncé, réalisé (+200)'],
    ['announced_failed', 'Annoncé, non réalisé (−200)'],
    ['defense', 'Réalisé par la défense (+200 par défenseur)'],
  ];
  // Poignées : mêmes points (20, 30, 40) ; nombre d'atouts à montrer selon
  // la table — 10, 13, 15 à 4 joueurs ; 13, 15, 18 sur une table de 3 avec
  // Relais (barème validé par le club le 2026-12-06).
  handfulCards = computed<Record<Handful, number>>(() =>
    this.entry()?.seats.some((s) => s.is_relais)
      ? { none: 0, simple: 13, double: 15, triple: 18 }
      : { none: 0, simple: 10, double: 13, triple: 15 }
  );
  calcIndex = signal<number | null>(null);
  calc = signal<Omit<DealInput, 'points'>>(this.freshCalc());
  calcPoints = signal('');
  calcResult = computed(() => {
    const raw = this.calcPoints().trim();
    if (!/^\d+$/.test(raw) || Number(raw) > 91) return null;
    return computeDeal({ ...this.calc(), points: Number(raw) });
  });
  entry = signal<TableEntry | null>(null);
  rows = signal<Row[]>([]);
  error = signal<string | null>(null);
  saveState = signal<'saved' | 'saving' | 'offline' | 'error'>('saved');
  saveError = signal('');

  private roundId = 0;
  private table = 0;
  private token = '';
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private poll: ReturnType<typeof setInterval> | null = null;

  editable = computed(() => this.entry()?.status === 'open');
  totals = computed(() => {
    const t: Record<Seat, number> = { N: 0, S: 0, E: 0, O: 0 };
    for (const r of this.rows()) if (this.complete(r)) for (const s of SEATS) t[s] += this.score(r, s);
    return t;
  });
  lastComplete = computed(() => {
    const r = this.rows();
    return r.length > 0 && this.complete(r[r.length - 1]);
  });
  // Toutes les donnes commencées doivent être complètes.
  canSubmit = computed(
    () => this.rows().some((r) => this.complete(r)) && this.rows().every((r) => this.complete(r) || this.blank(r))
  );

  private get storeKey(): string {
    return `pabb90-table-${this.roundId}-${this.table}-${this.token}`;
  }

  ngOnInit(): void {
    const pm = this.route.snapshot.paramMap;
    this.roundId = Number(pm.get('roundId'));
    this.table = Number(pm.get('table'));
    this.token = pm.get('token') ?? '';
    document.title = `Table ${this.table} — PABB90`;
    this.load(true);
    // Suivi de la confirmation (ou d'un renvoi pour correction) par le PC.
    this.poll = setInterval(() => {
      if (this.entry()?.status !== 'open') this.load(false);
      else if (this.saveState() === 'offline') this.flush();
    }, 10000);
  }

  ngOnDestroy(): void {
    if (this.poll) clearInterval(this.poll);
    if (this.saveTimer) clearTimeout(this.saveTimer);
  }

  private load(first: boolean): void {
    this.api.tableEntry(this.roundId, this.table, this.token).subscribe({
      next: (t) => {
        const wasOpen = this.entry()?.status === 'open';
        this.entry.set(t);
        this.error.set(null);
        const local = this.readLocal();
        if (first && t.status === 'open' && local && local.some((r) => this.complete(r)) && local.length >= t.hands.length) {
          // Saisie gardée sur le téléphone (coupure du réseau, page rechargée).
          this.rows.set(local);
          this.flush();
        } else if (first || !wasOpen) {
          this.rows.set(this.fromHands(t.hands));
        }
      },
      error: (e: HttpErrorResponse) => {
        if (e.status === 404) this.error.set('Ce QR code ne correspond à aucune table : vérifiez la feuille de marque.');
        else if (first) this.error.set('PC injoignable : vérifiez que le téléphone est connecté au Wi-Fi du club.');
      },
    });
  }

  private fromHands(hands: TableEntryHand[]): Row[] {
    const rows: Row[] = hands.map((h) => {
      const sc: Record<Seat, number> = { N: h.score_n, S: h.score_s, E: h.score_e, O: h.score_o };
      if (h.taker_seat) {
        const d = sc[h.taker_seat] / 3;
        const others = SEATS.filter((s) => s !== h.taker_seat);
        if (Number.isInteger(d) && others.every((s) => sc[s] === -d)) {
          return { taker: h.taker_seat, made: d >= 0, value: String(Math.abs(d)) };
        }
      }
      return { taker: '', made: true, value: '', raw: sc };
    });
    if (this.entry()?.status === 'open' && (rows.length === 0 || this.complete(rows[rows.length - 1]))) rows.push(this.emptyRow());
    return rows;
  }

  private emptyRow(): Row {
    return { taker: '', made: true, value: '' };
  }

  complete(r: Row): boolean {
    return !!r.raw || (r.taker !== '' && r.value.trim() !== '' && /^\d+$/.test(r.value.trim()));
  }

  private blank(r: Row): boolean {
    return !r.raw && r.taker === '' && r.value.trim() === '';
  }

  score(r: Row, s: Seat): number {
    if (r.raw) return r.raw[s];
    if (!this.complete(r)) return 0;
    const d = (r.made ? 1 : -1) * Number(r.value);
    const v = s === r.taker ? 3 * d : -d;
    return v === 0 ? 0 : v;
  }

  signed(v: number): string {
    return v > 0 ? `+${v}` : String(v);
  }

  private freshCalc(): Omit<DealInput, 'points'> {
    return { contract: 'garde', oudlers: 1, petitAuBout: 'none', handfulAttack: 'none', handfulDefense: 'none', slam: 'none' };
  }

  openCalc(i: number): void {
    this.calc.set(this.freshCalc());
    this.calcPoints.set('');
    this.calcIndex.set(i);
  }

  setCalc(p: Partial<Omit<DealInput, 'points'>>): void {
    this.calc.update((c) => ({ ...c, ...p }));
  }

  setCalcPoints(v: string): void {
    this.calcPoints.set(v.replace(/\D/g, ''));
  }

  // Le résultat calculé remplit la donne : fait/chuté selon son signe.
  useCalc(i: number): void {
    const res = this.calcResult();
    if (!res) return;
    this.patch(i, { made: res.result >= 0, value: String(Math.abs(res.result)) });
    this.calcIndex.set(null);
  }

  setTaker(i: number, s: Seat): void {
    this.patch(i, { taker: s });
  }
  setMade(i: number, made: boolean): void {
    this.patch(i, { made });
  }
  setValue(i: number, v: string): void {
    this.patch(i, { value: v.replace(/\D/g, '') });
  }

  addRow(): void {
    this.rows.update((r) => [...r, this.emptyRow()]);
  }

  removeLast(): void {
    this.rows.update((r) => r.slice(0, -1));
    this.scheduleSave();
  }

  private patch(i: number, p: Partial<Row>): void {
    this.rows.update((rows) => rows.map((r, k) => (k === i ? { ...r, ...p } : r)));
    this.scheduleSave();
  }

  private hands(): TableEntryHand[] {
    return this.rows()
      .filter((r) => this.complete(r))
      .map((r, k) => ({
        hand_number: k + 1,
        taker_seat: r.raw ? null : (r.taker as Seat),
        score_n: this.score(r, 'N'),
        score_s: this.score(r, 'S'),
        score_e: this.score(r, 'E'),
        score_o: this.score(r, 'O'),
      }));
  }

  private scheduleSave(): void {
    this.writeLocal();
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveState.set('saving');
    this.saveTimer = setTimeout(() => this.flush(), 600);
  }

  private flush(): void {
    if (!this.editable()) return;
    this.saveState.set('saving');
    this.api.saveTableEntry(this.roundId, this.table, this.token, this.hands()).subscribe({
      next: (t) => {
        this.saveState.set('saved');
        if (t.status !== 'open') this.entry.set(t);
      },
      error: (e: HttpErrorResponse) => {
        if (e.status === 0 || e.status >= 500) {
          this.saveState.set('offline');
        } else {
          this.saveState.set('error');
          this.saveError.set(e.error?.error || 'Enregistrement refusé');
          if (e.status === 400) this.load(false);
        }
      },
    });
  }

  submit(): void {
    if (!this.canSubmit()) return;
    if (!confirm('Les quatre joueurs sont-ils d’accord avec ce résultat ?\n\nIl sera transmis à l’organisateur et ne pourra plus être modifié sur ce téléphone.')) return;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.api.saveTableEntry(this.roundId, this.table, this.token, this.hands()).subscribe({
      next: () =>
        this.api.submitTableEntry(this.roundId, this.table, this.token).subscribe({
          next: (t) => {
            this.entry.set(t);
            this.rows.set(this.fromHands(t.hands));
            this.saveState.set('saved');
            this.clearLocal();
          },
          error: (e: HttpErrorResponse) => alert(e.error?.error || 'Transmission impossible : réessayez.'),
        }),
      error: (e: HttpErrorResponse) =>
        alert(e.status === 0 ? 'Pas de réseau : rapprochez-vous du Wi-Fi du club et réessayez.' : e.error?.error || 'Transmission impossible'),
    });
  }

  private writeLocal(): void {
    try {
      localStorage.setItem(this.storeKey, JSON.stringify(this.rows()));
    } catch {
      /* stockage indisponible : la saisie part quand même au PC */
    }
  }
  private readLocal(): Row[] | null {
    try {
      const v = localStorage.getItem(this.storeKey);
      return v ? (JSON.parse(v) as Row[]) : null;
    } catch {
      return null;
    }
  }
  private clearLocal(): void {
    try {
      localStorage.removeItem(this.storeKey);
    } catch {
      /* rien */
    }
  }
}
