import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import { ApiService } from '../../core/api.service';
import { TableEntry, TableEntryHand } from '../../core/api.types';
import {
  DonneRow, SEATS, Seat, donneComplete, donneDetail, donneFromHand, donneScore, donneSummary, emptyDonne, signed,
} from '../../shared/donne';
import { DonneEditor, DonnePlayer } from '../../shared/donne-editor';

// Une donne de la table : saisie au téléphone (`d`), ou saisie au PC sous
// une forme que le téléphone ne sait pas rouvrir (`raw`, affichée telle
// quelle).
interface Row {
  d: DonneRow | null;
  raw?: Record<Seat, number>;
}

// Saisie des résultats d'une table sur un téléphone (migrations 015 et 016),
// ouverte par le QR code de la feuille de marque, sans compte. La feuille
// papier reste tenue en parallèle. Chaque donne se saisit comme elle se
// joue (A preneur, B contrat et bouts, C points, D annonces, E résultat :
// composant partagé avec le marqueur autonome) — ou en résultat seul si la
// saisie détaillée est désactivée dans l'Administration. Une donne terminée
// se replie ; « Modifier » la rouvre. Enregistrement au fil de l'eau ; sans
// réseau, le téléphone garde la saisie et la renvoie dès que possible.
// « Valider la table » transmet le résultat à l'organisateur, qui le
// confirme au PC.
@Component({
  selector: 'app-table-entry',
  imports: [DonneEditor],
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
          <section class="donne" [class.done]="isDone(r)">
            @if (r.raw) {
              <div class="fold-head"><b>Donne {{ i + 1 }}</b><span class="fold-sum">saisie au PC</span></div>
              <div class="pts small">
                @for (s of seats; track s) {
                  <span [class.neg]="r.raw[s] < 0"><b>{{ s }}</b> {{ signed(r.raw[s]) }}</span>
                }
              </div>
            } @else if (r.d && editable() && (openIndex() === i || !isDone(r))) {
              <div class="dh">
                <span>Donne {{ i + 1 }}</span>
                <span>
                  @if (isDone(r) && i !== rows().length - 1) {
                    <button type="button" class="link" (click)="openIndex.set(null)">Fermer</button>
                  }
                  @if (i === rows().length - 1 && rows().length > 1) {
                    <button type="button" class="link danger" (click)="removeLast()">Supprimer</button>
                  }
                </span>
              </div>
              <app-donne-editor [row]="r.d" [players]="players()" [detailed]="detailed()" (rowChange)="patch(i, $event)" />
            } @else if (r.d) {
              <!-- Donne terminée, repliée ; « Modifier » la rouvre tant que la
                   table n'a pas transmis son résultat. -->
              <div class="fold-head">
                <b>Donne {{ i + 1 }}</b>
                <span class="fold-sum">{{ takerName(r.d) }} · {{ summary(r.d) }}</span>
                @if (editable()) {
                  <button type="button" class="link" (click)="openIndex.set(i)">Modifier</button>
                }
              </div>
              <div class="pts small">
                @for (s of seats; track s) {
                  <span [class.neg]="rowScore(r, s) < 0"><b>{{ s }}</b> {{ signed(rowScore(r, s)) }}</span>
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
    .sub { color: #5b6478; font-size: .9em; }
    .players, .donne { background: #fff; border-radius: 10px; padding: 8px 10px; margin-bottom: 10px; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
    .player { display: flex; align-items: center; gap: 10px; padding: 6px 0; }
    .player + .player { border-top: 1px solid #eef0f4; }
    .pname { flex: 1; }
    .ptot { font-weight: 700; font-variant-numeric: tabular-nums; }
    .seat { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 6px; font-weight: 700; }
    .seat[data-seat='N'] { background: #ffb74d; color: #4e342e; }
    .seat[data-seat='S'] { background: #4fc3f7; color: #01579b; }
    .seat[data-seat='E'] { background: #ff8a65; color: #4e342e; }
    .seat[data-seat='O'] { background: #aed581; color: #33691e; }
    .donne { border-left: 4px solid #cfd6e4; }
    .donne.done { border-left-color: #2e7d32; }
    .dh { display: flex; justify-content: space-between; align-items: center; font-weight: 700; }
    .fold-head { display: flex; align-items: center; gap: 8px; }
    .fold-sum { flex: 1; color: #5b6478; font-size: .9em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pts { display: flex; justify-content: space-between; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .small { font-size: .88em; }
    .neg { color: #c62828; }
    .add, .validate { display: block; width: 100%; padding: 14px; font-size: 1.05em; border-radius: 10px; margin-top: 10px; border: 1px solid #1565c0; }
    .add { background: #fff; color: #1565c0; }
    .validate { background: #1565c0; color: #fff; font-weight: 700; }
    button:disabled { opacity: .45; }
    .link { background: none; border: none; color: #1565c0; font-size: .95em; padding: 6px 0; }
    .link.danger { color: #c62828; }
    .save { text-align: center; color: #2e7d32; font-size: .9em; margin-top: 10px; }
    .save.warn { color: #b26a00; }
    .banner { padding: 10px 12px; border-radius: 8px; margin: 0 0 12px; }
    .banner.info { background: #e3f2fd; color: #0d47a1; }
    .banner.ok { background: #e8f5e9; color: #1b5e20; }
    .banner.err { background: #ffebee; color: #b71c1c; }
    .muted { color: #5b6478; }
  `,
})
export class TableEntryPage implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);

  readonly seats = SEATS;
  readonly signed = signed;
  readonly summary = donneSummary;
  entry = signal<TableEntry | null>(null);
  rows = signal<Row[]>([]);
  // Donne ouverte ; les donnes terminées sont repliées.
  openIndex = signal<number | null>(null);
  error = signal<string | null>(null);
  saveState = signal<'saved' | 'saving' | 'offline' | 'error'>('saved');
  saveError = signal('');

  private roundId = 0;
  private table = 0;
  private token = '';
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private poll: ReturnType<typeof setInterval> | null = null;

  editable = computed(() => this.entry()?.status === 'open');
  // Saisie détaillée (option de l'Administration, activée par défaut) ;
  // sinon, le seul résultat noté sur la feuille.
  detailed = computed(() => this.entry()?.calculator_enabled !== false);
  players = computed<DonnePlayer[]>(() =>
    (this.entry()?.seats ?? []).map((s) => ({ seat: s.seat, name: s.firstname || s.name, relais: s.is_relais }))
  );
  totals = computed(() => {
    const t: Record<Seat, number> = { N: 0, S: 0, E: 0, O: 0 };
    for (const r of this.rows()) for (const s of SEATS) t[s] += this.rowScore(r, s);
    return t;
  });
  lastComplete = computed(() => {
    const r = this.rows();
    return r.length > 0 && this.isDone(r[r.length - 1]);
  });
  // Au moins une donne, et toutes les donnes commencées complètes.
  canSubmit = computed(() => this.rows().some((r) => this.isDone(r)) && this.rows().every((r) => this.isDone(r) || this.blank(r)));

  private get storeKey(): string {
    return `pabb90-table-v2-${this.roundId}-${this.table}-${this.token}`;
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

  isDone(r: Row): boolean {
    return !!r.raw || (!!r.d && donneComplete(r.d));
  }
  private blank(r: Row): boolean {
    return !!r.d && !r.d.taker && !r.d.contract && r.d.oudlers === null && !r.d.points && !r.d.gap && !r.d.resultValue;
  }
  rowScore(r: Row, s: Seat): number {
    if (r.raw) return r.raw[s];
    return r.d ? donneScore(r.d, s) : 0;
  }
  takerName(d: DonneRow): string {
    return this.players().find((p) => p.seat === d.taker)?.name ?? '';
  }

  private newRow(): Row {
    return { d: emptyDonne(this.detailed() ? 'points' : 'result') };
  }

  private load(first: boolean): void {
    this.api.tableEntry(this.roundId, this.table, this.token).subscribe({
      next: (t) => {
        const wasOpen = this.entry()?.status === 'open';
        this.entry.set(t);
        this.error.set(null);
        const local = this.readLocal();
        if (first && t.status === 'open' && local && local.some((r) => this.isDone(r)) && local.length >= t.hands.length) {
          // Saisie gardée sur le téléphone (coupure du réseau, page rechargée).
          this.rows.set(local);
          this.flush();
        } else if (first || !wasOpen) {
          this.rows.set(this.fromHands(t.hands));
        }
        // La donne en cours (la dernière, si elle est à compléter) reste
        // ouverte pendant la saisie, même une fois complète.
        const rows = this.rows();
        this.openIndex.set(rows.length > 0 && !this.isDone(rows[rows.length - 1]) ? rows.length - 1 : null);
      },
      error: (e: HttpErrorResponse) => {
        if (e.status === 404) this.error.set('Ce QR code ne correspond à aucune table : vérifiez la feuille de marque.');
        else if (first) this.error.set('PC injoignable : vérifiez que le téléphone est connecté au Wi-Fi du club.');
      },
    });
  }

  private fromHands(hands: TableEntryHand[]): Row[] {
    const rows: Row[] = hands.map((h) => {
      const d = donneFromHand(h);
      return d ? { d } : { d: null, raw: { N: h.score_n, S: h.score_s, E: h.score_e, O: h.score_o } };
    });
    if (this.entry()?.status === 'open' && (rows.length === 0 || this.isDone(rows[rows.length - 1]))) rows.push(this.newRow());
    return rows;
  }

  addRow(): void {
    this.rows.update((r) => [...r, this.newRow()]);
    this.openIndex.set(this.rows().length - 1);
  }

  removeLast(): void {
    if (!confirm('Supprimer la dernière donne ?')) return;
    this.rows.update((r) => r.slice(0, -1));
    this.openIndex.set(null);
    this.scheduleSave();
  }

  patch(i: number, p: Partial<DonneRow>): void {
    this.rows.update((rows) => rows.map((r, k) => (k === i && r.d ? { d: { ...r.d, ...p } } : r)));
    this.scheduleSave();
  }

  private hands(): TableEntryHand[] {
    return this.rows()
      .filter((r) => this.isDone(r))
      .map((r, k) => ({
        hand_number: k + 1,
        taker_seat: r.d ? (r.d.taker as Seat) : null,
        score_n: this.rowScore(r, 'N'),
        score_s: this.rowScore(r, 'S'),
        score_e: this.rowScore(r, 'E'),
        score_o: this.rowScore(r, 'O'),
        detail: r.d ? donneDetail(r.d) : null,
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
            this.openIndex.set(null);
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
