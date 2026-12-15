import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { from, of } from 'rxjs';
import { concatMap, toArray } from 'rxjs/operators';

import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatChipsModule } from '@angular/material/chips';

import { ApiService } from '../../core/api.service';
import { Hand, Round, RoundSeat, Seat, TableResult } from '../../core/api.types';

const SEATS: Seat[] = ['N', 'S', 'E', 'O'];
const DEFAULT_DONNES = 6;

// Une ligne de saisie (mode détail : une donne ; mode global : la table).
// Les scores sont des chaînes : vide = pas encore saisi. `auto` marque le
// siège calculé automatiquement pour que la somme fasse 0.
interface Row {
  id: number | null; // hand id existant, null = à créer
  hand_number: number;
  taker: Seat | '';
  // Résultat de la donne pour le preneur, tel que noté sur la feuille de
  // marque : le preneur marque 3 × ce score, chacun des trois autres son
  // opposé (somme = 0).
  deal: string;
  scores: Record<Seat, string>;
  auto: Seat | null;
}

@Component({
  selector: 'app-scoring-page',
  imports: [
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatButtonToggleModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatChipsModule,
  ],
  template: `
    <div class="topbar">
      <a [routerLink]="['/rounds', roundId()]" class="back">
        <mat-icon>arrow_back</mat-icon> Manche {{ round()?.round_number }}
      </a>
      @if (nextRoundId(); as nid) {
        <!-- Passer à la manche suivante sans repasser par la page de la
             manche (retour terrain n°14). -->
        <a mat-stroked-button class="next-round" [routerLink]="['/rounds', nid]">
          <mat-icon>skip_next</mat-icon>
          Manche {{ (round()?.round_number ?? 0) + 1 }}
        </a>
      }
      <!-- Raccourcis : les résultats arrivent dans un ordre aléatoire, on
           passe d'une table à l'autre sans repasser par la manche. -->
      <div class="tables-nav" [title]="validatedTables().size + ' table(s) validée(s) sur ' + allTables().length">
        @for (t of allTables(); track t.table_number) {
          <a
            [routerLink]="['/rounds', roundId(), 'tables', t.table_number]"
            class="tab"
            [class.current]="t.table_number === tableNumber()"
            [class.done]="validatedTables().has(t.table_number)"
            [class.started]="startedTables().has(t.table_number)"
          >
            @if (validatedTables().has(t.table_number)) {
              <mat-icon>check</mat-icon>
            } @else if (startedTables().has(t.table_number)) {
              <mat-icon>edit</mat-icon>
            }
            Table {{ t.table_number }}
          </a>
        }
      </div>
    </div>

    <h1>Saisie — Manche {{ round()?.round_number }}, Table {{ tableNumber() }}</h1>

    @if (loading()) {
      <mat-progress-spinner mode="indeterminate" diameter="40" />
    } @else {
      <mat-card class="players">
        <mat-card-content>
          <div class="seat-row">
            @for (s of seatsAll; track s) {
              <div class="seat-card" [attr.data-seat]="s" [class.vacant]="!playerAt(s)">
                <div class="seat-letter">{{ seatLabel(s) }}</div>
                <div class="player">{{ playerAt(s) || 'place vide' }}</div>
                @if (table(); as t) {
                  <div class="total-value">{{ playerAt(s) ? scoreFor(t, s) : '' }}</div>
                }
              </div>
            }
          </div>
        </mat-card-content>
      </mat-card>

      <div class="mode-bar">
        <mat-button-toggle-group [value]="entryMode()" (change)="switchMode($event.value)">
          <mat-button-toggle value="global">Résultat global de la table</mat-button-toggle>
          <mat-button-toggle value="detail">Détail donne par donne</mat-button-toggle>
        </mat-button-toggle-group>
        <span class="spacer"></span>
        @if (table()?.validated) {
          <mat-chip class="validated-chip"><mat-icon>check</mat-icon> Table validée</mat-chip>
        }
        <button
          mat-flat-button
          color="primary"
          (click)="save()"
          [disabled]="saving() || !canSave()"
        >
          <mat-icon>check</mat-icon>
          {{ table()?.validated ? 'Enregistrer les corrections' : 'Valider le résultat de la table' }}
        </button>
      </div>

      <!-- Résultat envoyé par la table depuis un téléphone (migration 015) :
           il ne compte qu'une fois confirmé ici. -->
      @if (table()?.submitted_at && !table()?.validated) {
        <div class="proposed-banner">
          <mat-icon>smartphone</mat-icon>
          <div>
            <strong>Résultat envoyé par la table depuis un téléphone.</strong>
            Vérifiez-le avec la feuille de marque, puis « Valider le résultat de
            la table » pour l'enregistrer. En cas d'erreur, corrigez-le ici ou
            renvoyez-le à la table.
          </div>
          <button mat-stroked-button type="button" (click)="reopenForTable()">
            <mat-icon>undo</mat-icon> Renvoyer à la table
          </button>
        </div>
      }

      @if (entryMode() === 'global') {
        <mat-card class="entry">
          <mat-card-content>
            <p class="hint">
              Un score par joueur pour toute la manche. Saisis-en
              {{ activeSeats().length - 1 }}, le dernier se calcule pour que la
              somme fasse 0. <strong>Entrée</strong> passe à la case suivante et,
              quand la table est complète, l'enregistre, la valide et passe à
              la table suivante.
              @if (table()?.validated) {
                Table déjà validée : Entrée passe d'une case à l'autre sans rien
                enregistrer, « Enregistrer les corrections » enregistre.
              }
            </p>
            @if ((table()?.hands?.length ?? 0) > 1) {
              <p class="warn">
                Cette table a {{ table()!.hands.length }} donnes détaillées : les
                cases ci-dessous en montrent le total. Enregistrer ici les
                remplacerait par ce seul résultat.
              </p>
            }
            <table class="grid">
              <thead>
                <tr>
                  @for (s of seatsAll; track s) {
                    <th [class.vacant]="!playerAt(s)">
                      <span class="seat" [attr.data-seat]="s">{{ s }}</span>
                      <div class="name">{{ playerAt(s) || '—' }}</div>
                    </th>
                  }
                  <th class="sum">Somme</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  @for (s of seatsAll; track s) {
                    <td [class.vacant]="!playerAt(s)">
                      <input
                        class="score"
                        [class.auto]="globalRow().auto === s"
                        type="text"
                        inputmode="numeric"
                        pattern="-?[0-9]*"
                        [value]="globalRow().scores[s]"
                        [disabled]="!playerAt(s)"
                        (input)="onScore(globalRow(), s, $any($event.target).value)"
                        (keydown.enter)="afterScore($event)"
                        (focus)="$any($event.target).select()"
                      />
                    </td>
                  }
                  <td class="sum" [class.ok]="rowSum(globalRow()) === 0" [class.bad]="rowSum(globalRow()) !== 0">
                    {{ rowSum(globalRow()) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </mat-card-content>
        </mat-card>
      } @else {
        <mat-card class="entry">
          <mat-card-content>
            <p class="hint">
              Saisis le <strong>score de la donne</strong>, coche le preneur :
              il marque trois fois ce score et les trois autres son opposé.
              <strong>Entrée</strong> passe à la donne suivante et, à la
              dernière, enregistre et valide la table, puis passe à la table
              suivante. Les cases N/S/E/O restent modifiables à la main.
              @if (table()?.validated) {
                Table déjà validée : rien ne s'enregistre tout seul,
                « Enregistrer les corrections » enregistre.
              }
            </p>
            <table class="grid detail">
              <thead>
                <tr>
                  <th class="num">Donne</th>
                  <th class="taker">Preneur</th>
                  <th class="dealcol">Score</th>
                  @for (s of seatsAll; track s) {
                    <th [class.vacant]="!playerAt(s)">
                      <span class="seat" [attr.data-seat]="s">{{ s }}</span>
                      <div class="name">{{ playerAt(s) || '—' }}</div>
                    </th>
                  }
                  <th class="sum">Somme</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track row.hand_number) {
                  <tr>
                    <td class="num">{{ row.hand_number }}</td>
                    <td class="taker">
                      <!-- Une case par orientation : plus rapide qu'une liste
                           déroulante quand on recopie 6 donnes. -->
                      <div class="taker-radios">
                        @for (s of activeSeats(); track s) {
                          <label class="taker-radio" [class.on]="row.taker === s">
                            <input
                              type="radio"
                              [name]="'taker-' + row.hand_number"
                              [value]="s"
                              [checked]="row.taker === s"
                              (change)="setTaker(row, s)"
                              (keydown.enter)="afterTaker($event, row)"
                            />
                            {{ s }}
                          </label>
                        }
                      </div>
                    </td>
                    <td class="dealcol">
                      <input
                        class="deal"
                        type="text"
                        inputmode="numeric"
                        pattern="-?[0-9]*"
                        [value]="row.deal"
                        title="Score de la donne, puis cocher le preneur"
                        (input)="onDeal(row, $any($event.target).value)"
                        (keydown.enter)="afterDeal($event)"
                        (focus)="$any($event.target).select()"
                      />
                    </td>
                    @for (s of seatsAll; track s) {
                      <td [class.vacant]="!playerAt(s)">
                        <input
                          class="score"
                          [class.auto]="row.auto === s"
                          type="text"
                          inputmode="numeric"
                          pattern="-?[0-9]*"
                          [value]="row.scores[s]"
                          [disabled]="!playerAt(s)"
                          (input)="onScore(row, s, $any($event.target).value)"
                          (keydown.enter)="afterScore($event)"
                          (focus)="$any($event.target).select()"
                        />
                      </td>
                    }
                    <td class="sum" [class.ok]="rowEmpty(row) || rowSum(row) === 0" [class.bad]="!rowEmpty(row) && rowSum(row) !== 0">
                      {{ rowEmpty(row) ? '' : rowSum(row) }}
                    </td>
                    <td>
                      <button mat-icon-button type="button" (click)="clearRow(row)" title="Effacer la donne">
                        <mat-icon>backspace</mat-icon>
                      </button>
                    </td>
                  </tr>
                }
                <tr class="totals">
                  <td class="num" colspan="3">Total</td>
                  @for (s of seatsAll; track s) {
                    <td [class.vacant]="!playerAt(s)">{{ playerAt(s) ? colTotal(s) : '' }}</td>
                  }
                  <td class="sum" [class.ok]="grandTotal() === 0" [class.bad]="grandTotal() !== 0">{{ grandTotal() }}</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
            <button mat-button type="button" (click)="addRow()">
              <mat-icon>add</mat-icon> Ajouter une donne
            </button>
          </mat-card-content>
        </mat-card>
      }

      @if (table()?.validated && nextTable(); as n) {
        <div class="next">
          <a mat-stroked-button color="primary" [routerLink]="['/rounds', roundId(), 'tables', n]">
            Table {{ n }} suivante <mat-icon>arrow_forward</mat-icon>
          </a>
          <a mat-button [routerLink]="['/rounds', roundId(), 'ranking']">
            <mat-icon>format_list_numbered</mat-icon> Classement de la manche
          </a>
        </div>
      } @else if (table()?.validated) {
        <div class="next">
          <a mat-flat-button color="primary" [routerLink]="['/rounds', roundId(), 'ranking']">
            <mat-icon>format_list_numbered</mat-icon> Toutes les tables sont validées : classement de la manche
          </a>
        </div>
      }
    }
  `,
  styles: `
    .topbar { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 8px; }
    .back { display: inline-flex; align-items: center; gap: 4px; text-decoration: none; color: #1976d2; }
    .tables-nav { display: flex; gap: 6px; flex-wrap: wrap; }
    .next-round { margin-left: auto; }
    .tab {
      display: inline-flex; align-items: center; gap: 2px;
      padding: 4px 10px; border-radius: 16px; border: 1px solid #bdbdbd;
      text-decoration: none; color: #424242; font-size: 0.9em;
    }
    .tab mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .tab.done { background: #e8f5e9; border-color: #2e7d32; color: #1b5e20; font-weight: 700; }
    .tab.started { background: #fff3e0; border-color: #ef6c00; color: #8a4b00; font-weight: 600; }
    .tab.current { background: #1976d2; border-color: #1976d2; color: #fff; font-weight: 600; }
    h1 { margin: 8px 0 16px; }
    .players { margin-bottom: 12px; }
    .seat-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
    .seat-card { padding: 10px; border-radius: 8px; text-align: center; }
    .seat-card[data-seat="N"] { background: #ffb74d; color: #4e342e; }
    .seat-card[data-seat="S"] { background: #4fc3f7; color: #01579b; }
    .seat-card[data-seat="E"] { background: #ff8a65; color: #4e342e; }
    .seat-card[data-seat="O"] { background: #aed581; color: #33691e; }
    .seat-card.vacant { opacity: 0.45; }
    .seat-letter { font-size: 1.1em; font-weight: 700; }
    .player { font-size: 1em; font-weight: 600; }
    .total-value { font-size: 1.5em; font-weight: 700; margin-top: 4px; min-height: 1.2em; }
    .mode-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
    .spacer { flex: 1 1 auto; }
    .validated-chip { background: #c8e6c9; }
    .proposed-banner { display: flex; align-items: center; gap: 12px; background: #e3f2fd; color: #0d47a1; border-radius: 8px; padding: 10px 14px; margin: 0 0 12px; }
    .proposed-banner div { flex: 1; }
    .entry { margin-bottom: 16px; }
    .hint { color: #616161; margin: 0 0 12px; }
    .grid { border-collapse: collapse; width: 100%; }
    .grid th, .grid td { padding: 6px 8px; text-align: center; border-bottom: 1px solid #eee; }
    .grid th .name { font-weight: 500; font-size: 0.85em; color: #424242; margin-top: 2px; }
    .grid th.vacant, .grid td.vacant { opacity: 0.4; }
    .grid .num { width: 60px; font-weight: 600; }
    .grid .taker { width: 132px; }
    .taker-radios { display: flex; gap: 2px; justify-content: center; }
    .taker-radio {
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 28px; padding: 3px 4px; border: 1px solid #bdbdbd;
      border-radius: 4px; cursor: pointer; font-weight: 600; font-size: 0.95em;
    }
    .taker-radio input { margin: 0 2px 0 0; }
    .taker-radio.on { background: #1976d2; border-color: #1976d2; color: #fff; }
    .grid .dealcol { width: 92px; }
    input.deal {
      width: 76px; font-size: 1.15em; text-align: center; padding: 6px 4px;
      border: 1px solid #bdbdbd; border-radius: 6px;
    }
    input.deal:focus { outline: 2px solid #1976d2; border-color: #1976d2; }
    input.deal:disabled { background: #f5f5f5; }
    .warn { color: #e65100; font-weight: 500; margin: 0 0 12px; }
    .grid .sum { width: 80px; font-weight: 700; }
    .sum.ok { color: #2e7d32; }
    .sum.bad { color: #c62828; }
    .totals td { font-weight: 700; background: #fafafa; }
    input.score {
      width: 90px; font-size: 1.25em; text-align: center; padding: 6px 4px;
      border: 1px solid #bdbdbd; border-radius: 6px;
      -moz-appearance: textfield; appearance: textfield;
    }
    input.score:focus { outline: 2px solid #1976d2; border-color: #1976d2; }
    input.score.auto { background: #fff8e1; border-style: dashed; }
    input.score:disabled { background: #f5f5f5; }
    .seat {
      display: inline-block; min-width: 24px; padding: 2px 6px; border-radius: 4px; font-weight: 700;
    }
    .seat[data-seat='N'] { background: #ffb74d; color: #4e342e; }
    .seat[data-seat='S'] { background: #4fc3f7; color: #01579b; }
    .seat[data-seat='E'] { background: #ff8a65; color: #4e342e; }
    .seat[data-seat='O'] { background: #aed581; color: #33691e; }
    .next { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin-top: 8px; }
  `,
})
export class ScoringPage implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snack = inject(MatSnackBar);

  seatsAll = SEATS;

  loading = signal(true);
  saving = signal(false);
  roundId = signal(0);
  tableNumber = signal(0);
  round = signal<Round | null>(null);
  seats = signal<RoundSeat[]>([]);
  table = signal<TableResult | null>(null);
  validatedTables = signal<Set<number>>(new Set());
  // Saisie commencée mais table pas encore validée (cartouche orange).
  startedTables = signal<Set<number>>(new Set());
  nextRoundId = signal<number | null>(null);
  entryMode = signal<'global' | 'detail'>('global');

  rows = signal<Row[]>([]);
  globalRow = signal<Row>(this.emptyRow(1));

  allTables = computed(() => this.round()?.tables ?? []);
  activeSeats = computed<Seat[]>(() =>
    SEATS.filter((s) => this.seats().some((x) => x.seat === s))
  );

  ngOnInit(): void {
    // La page est réutilisée d'une table à l'autre (raccourcis) : on
    // recharge à chaque changement de paramètre.
    this.route.paramMap.subscribe((pm) => {
      this.roundId.set(Number(pm.get('id')));
      this.tableNumber.set(Number(pm.get('tableNumber')));
      this.loadAll();
    });
  }

  // Résultat proposé depuis un téléphone : la table peut de nouveau le
  // modifier (le téléphone le voit sous 10 s).
  reopenForTable(): void {
    if (!confirm('Renvoyer ce résultat à la table pour qu’elle le corrige sur son téléphone ?')) return;
    this.api.reopenTableEntry(this.roundId(), this.tableNumber()).subscribe({
      next: () => {
        this.snack.open('Résultat renvoyé à la table', 'Fermer', { duration: 2500 });
        this.loadAll();
      },
      error: (e) => this.snack.open(e?.error?.error || 'Renvoi impossible', 'Fermer', { duration: 3000 }),
    });
  }

  // ---------------------------------------------------------------- chargement

  loadAll(): void {
    this.loading.set(true);
    this.api.round(this.roundId()).subscribe({
      next: (round) => {
        this.round.set(round);
        const tableSeats = (round.tables || []).find(
          (x) => x.table_number === this.tableNumber()
        );
        this.seats.set(tableSeats?.seats || []);
        this.api.rounds(round.sub_tournament_id).subscribe((rounds) => {
          const next = rounds.find((x) => x.round_number === round.round_number + 1);
          this.nextRoundId.set(next ? next.id : null);
        });
        this.api.tableResults(this.roundId()).subscribe((all) => {
          this.validatedTables.set(
            new Set(all.filter((t) => !!t.validated).map((t) => t.table_number))
          );
          this.startedTables.set(
            new Set(all.filter((t) => !t.validated && (t.hands?.length ?? 0) > 0).map((t) => t.table_number))
          );
        });
        this.api.tableResult(this.roundId(), this.tableNumber()).subscribe({
          next: (tr) => {
            this.table.set(tr);
            this.validatedAtLoad = !!tr.validated;
            this.fillFrom(tr);
            this.loading.set(false);
            this.focusFirstField();
          },
          error: () => {
            // Pas encore de table_result : grille vierge.
            this.table.set(null);
            this.validatedAtLoad = false;
            this.fillFrom(null);
            this.loading.set(false);
            this.focusFirstField();
          },
        });
      },
      error: () => {
        this.snack.open('Manche introuvable', 'Fermer', { duration: 3000 });
        this.loading.set(false);
      },
    });
  }

  private emptyRow(n: number): Row {
    return { id: null, hand_number: n, taker: '', deal: '', scores: { N: '', S: '', E: '', O: '' }, auto: null };
  }

  private rowFromHand(h: Hand): Row {
    const scores: Record<Seat, string> = {
      N: String(h.score_n), S: String(h.score_s), E: String(h.score_e), O: String(h.score_o),
    };
    // Le score de la donne n'est pas stocké : on le retrouve depuis le
    // preneur (son score vaut trois fois celui de la donne).
    const taker = h.taker_seat ?? '';
    const deal = taker ? String(Math.round(Number(scores[taker]) / 3)) : '';
    return { id: h.id, hand_number: h.hand_number, taker, deal, scores, auto: null };
  }

  // À l'ouverture d'une table, le curseur se place dans la première case
  // saisissable (Nord, ou Sud si la table est à 3) : on saisit au clavier
  // sans toucher la souris.
  private focusFirstField(): void {
    setTimeout(() => {
      // En détail, la saisie commence par le score de la donne ; en global,
      // par la première orientation occupée (Nord le plus souvent).
      const selector =
        this.entryMode() === 'detail'
          ? 'input.deal'
          : 'input.score:not([disabled])';
      const first = document.querySelector<HTMLInputElement>(selector);
      if (first) {
        first.focus();
        first.select();
      }
    }, 60);
  }

  // Totaux de la table, tels que le back les a recalculés.
  private totalsRow(tr: TableResult): Row {
    const r = this.emptyRow(1);
    for (const s of SEATS) r.scores[s] = String(this.scoreFor(tr, s));
    return r;
  }

  private fillFrom(tr: TableResult | null): void {
    const hands = tr?.hands ?? [];
    if (hands.length > 1) {
      // Saisie détaillée existante → mode détail, toutes les donnes visibles.
      this.entryMode.set('detail');
      const rows = hands.map((h) => this.rowFromHand(h));
      const max = Math.max(DEFAULT_DONNES, ...rows.map((r) => r.hand_number));
      for (let n = 1; n <= max; n++) {
        if (!rows.some((r) => r.hand_number === n)) rows.push(this.emptyRow(n));
      }
      rows.sort((a, b) => a.hand_number - b.hand_number);
      this.rows.set(rows);
      // Le mode « résultat global » affiche le total de la table : il était
      // vide après une saisie détaillée (retour terrain n°10).
      this.globalRow.set(tr ? this.totalsRow(tr) : this.emptyRow(1));
    } else {
      this.entryMode.set('global');
      this.globalRow.set(hands.length === 1 ? this.rowFromHand(hands[0]) : this.emptyRow(1));
      this.rows.set(Array.from({ length: DEFAULT_DONNES }, (_, i) => this.emptyRow(i + 1)));
    }
    // Seuls les sièges vides (table de 3 sans Relais) portent un 0 figé :
    // aucune case de joueur n'est pré-remplie, un 0 doit être voulu.
    for (const s of SEATS) {
      if (!this.playerAt(s)) {
        this.globalRow().scores[s] = '0';
        for (const r of this.rows()) r.scores[s] = '0';
      }
    }
  }

  switchMode(mode: 'global' | 'detail'): void {
    this.entryMode.set(mode);
    this.focusFirstField();
  }

  // ---------------------------------------------------------------- helpers

  playerAt(seat: Seat): string {
    const s = this.seats().find((x) => x.seat === seat);
    return s ? `${s.name} ${s.firstname}` : '';
  }

  seatLabel(seat: Seat): string {
    return { N: 'Nord', S: 'Sud', E: 'Est', O: 'Ouest' }[seat];
  }

  scoreFor(t: TableResult, seat: Seat): number {
    const k = `score_${seat.toLowerCase()}` as keyof TableResult;
    return Number(t[k] ?? 0);
  }

  private num(v: string): number {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : 0;
  }

  rowSum(row: Row): number {
    return this.activeSeats().reduce((acc, s) => acc + this.num(row.scores[s]), 0);
  }

  // Ligne "vide" = aucun score saisi à la main (sièges vides ignorés).
  rowEmpty(row: Row): boolean {
    return this.activeSeats().every((s) => row.scores[s] === '' || row.auto === s);
  }

  // Ligne complète : chaque joueur a son score (saisi ou calculé). Une case
  // vide comptait pour 0 : « 0 » puis Entrée dans Nord, cases suivantes
  // vides, donnait une somme nulle et proposait d'enregistrer ; une seconde
  // Entrée validait la table à 0/0/0/0 (retour du 2026-12-10 : « les 4
  // cases préremplies de 0 »).
  rowComplete(row: Row): boolean {
    return this.activeSeats().every((s) => row.scores[s] !== '' && row.scores[s] !== '-');
  }

  // Les Row sont mutées : le focus revient sur la première case au
  // changement de mode, d'où un sélecteur dédié pour chaque famille.
  seatFieldSelector = 'input.score:not([disabled])';

  colTotal(seat: Seat): number {
    return this.rows().reduce((acc, r) => acc + this.num(r.scores[seat]), 0);
  }

  grandTotal(): number {
    return this.activeSeats().reduce((acc, s) => acc + this.colTotal(s), 0);
  }

  nextTable(): number | null {
    const done = this.validatedTables();
    const after = this.allTables()
      .map((t) => t.table_number)
      .filter((n) => !done.has(n) && n !== this.tableNumber());
    if (after.length === 0) return null;
    const next = after.find((n) => n > this.tableNumber());
    return next ?? after[0];
  }

  // ---------------------------------------------------------------- saisie

  // Un score saisi : si tous les autres sièges actifs sont remplis à la
  // main, le dernier vide (ou celui déjà auto) prend l'opposé de la somme.
  onScore(row: Row, seat: Seat, value: string): void {
    const clean = value.replace(/[^0-9-]/g, '');
    row.scores[seat] = clean;
    if (row.auto === seat) row.auto = null; // l'utilisateur reprend la main
    const active = this.activeSeats();
    const manual = active.filter((s) => s !== row.auto && row.scores[s] !== '');
    const free = active.filter((s) => s === row.auto || row.scores[s] === '');
    if (manual.length === active.length - 1 && free.length === 1) {
      const target = free[0];
      const sum = manual.reduce((acc, s) => acc + this.num(row.scores[s]), 0);
      row.scores[target] = String(-sum);
      row.auto = target;
    } else if (row.auto && manual.length < active.length - 1) {
      row.scores[row.auto] = '';
      row.auto = null;
    } else if (manual.length === active.length && free.length === 0) {
      // Ligne complète sans case « auto » : c'est une donne relue depuis la
      // base qu'on vient de corriger. Rien ne rééquilibrait, et la dernière
      // valeur devait être refaite à la main (retour terrain n°18). On
      // recalcule le dernier siège — par convention celui que la saisie
      // calcule, Ouest — sauf si c'est justement celui qu'on corrige : dans
      // ce cas la somme passe au rouge, et c'est à l'utilisateur de trancher.
      const last = active[active.length - 1];
      if (seat !== last) {
        const others = active.filter((s) => s !== last);
        const sum = others.reduce((acc, s) => acc + this.num(row.scores[s]), 0);
        row.scores[last] = String(-sum);
        row.auto = last;
      }
    }
    this.touch();
  }

  // Entrée valide la case et passe à la suivante (les cases grisées d'un
  // siège vide sont sautées). Sur la dernière, on sort du champ : le bouton
  // de validation est alors accessible au clavier.
  nextField(ev: Event): void {
    this.nextIn(ev, this.seatFieldSelector);
  }

  // Entrée depuis une case de score : si la table est complète et équilibrée,
  // on enregistre et on valide sans autre geste — c'est la fin de la saisie
  // d'une table. Sinon on passe simplement à la case suivante.
  afterScore(ev: Event): void {
    if (this.autoSaveAllowed()) {
      (ev.target as HTMLInputElement).blur();
      this.save(true);
      return;
    }
    this.nextField(ev);
  }

  // Entrée depuis la case du preneur : l'ordre du club est score, preneur,
  // Entrée — le focus est donc sur le bouton radio et non sur le champ.
  // On enchaîne sur le score de la donne suivante, ou on valide la table.
  afterTaker(ev: Event, row: Row): void {
    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input.deal'));
    const idx = this.rows().indexOf(row);
    const next = idx >= 0 ? inputs[idx + 1] : null;
    const filled = this.rows().filter((r) => !this.rowEmpty(r)).length;
    if (filled === this.rows().length && this.autoSaveAllowed()) {
      (ev.target as HTMLInputElement).blur();
      this.save(true);
      return;
    }
    if (next) {
      next.focus();
      next.select();
    }
  }

  // Entrée depuis un score de donne : donne suivante, ou validation de la
  // table quand toutes les donnes sont remplies.
  afterDeal(ev: Event): void {
    const filled = this.rows().filter((r) => !this.rowEmpty(r)).length;
    if (filled === this.rows().length && this.autoSaveAllowed()) {
      (ev.target as HTMLInputElement).blur();
      this.save(true);
      return;
    }
    this.nextIn(ev, 'input.deal');
  }

  setTaker(row: Row, v: string): void {
    row.taker = (v as Seat) || '';
    // Le preneur change : on recalcule la répartition si un score est déjà là.
    if (row.deal !== '') this.applyDeal(row);
    this.touch();
    // Ordre de saisie du club : score, preneur, puis donne suivante. Le
    // choix du preneur suffit à avancer, sans toucher au clavier ; à la
    // dernière donne il enregistre et valide la table.
    if (this.entryMode() === 'detail' && row.deal !== '') this.advanceAfterTaker(row);
  }

  private advanceAfterTaker(row: Row): void {
    const rows = this.rows();
    const idx = rows.indexOf(row);
    const allFilled = rows.every((r) => !this.rowEmpty(r));
    if (allFilled && this.autoSaveAllowed()) {
      setTimeout(() => this.save(true), 80);
      return;
    }
    setTimeout(() => {
      const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input.deal'));
      const next = idx >= 0 ? inputs[idx + 1] : null;
      if (next) {
        next.focus();
        next.select();
      }
    }, 60);
  }

  // Score de la donne saisi : le preneur marque 3 × ce score, chacun des
  // trois autres son opposé. C'est la règle de marque du club.
  onDeal(row: Row, value: string): void {
    row.deal = value.replace(/[^0-9-]/g, '');
    this.applyDeal(row);
    this.touch();
  }

  private applyDeal(row: Row): void {
    if (!row.taker) return;
    if (row.deal === '' || row.deal === '-') {
      for (const s of this.activeSeats()) row.scores[s] = '';
      row.auto = null;
      return;
    }
    const d = this.num(row.deal);
    for (const s of SEATS) {
      if (!this.playerAt(s)) continue;
      row.scores[s] = s === row.taker ? String(d * 3) : String(-d);
    }
    row.auto = null;
  }

  // Entrée : passe au champ suivant de la même famille (les scores entre
  // eux, les scores de donne entre eux).
  nextIn(ev: Event, selector: string): void {
    const el = ev.target as HTMLInputElement;
    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>(selector));
    const i = inputs.indexOf(el);
    if (i === -1) return;
    const next = inputs[i + 1];
    if (next) {
      next.focus();
      next.select();
    } else {
      el.blur();
    }
  }

  clearRow(row: Row): void {
    for (const s of this.activeSeats()) row.scores[s] = '';
    row.taker = '';
    row.deal = '';
    row.auto = null;
    this.touch();
  }

  addRow(): void {
    const n = this.rows().length + 1;
    const r = this.emptyRow(n);
    for (const s of SEATS) if (!this.playerAt(s)) r.scores[s] = '0';
    this.rows.update((rs) => [...rs, r]);
  }

  // Les Row sont mutées en place ; on force le rafraîchissement des signaux.
  private touch(): void {
    this.rows.update((rs) => [...rs]);
    this.globalRow.update((r) => ({ ...r }));
  }

  canSave(): boolean {
    if (this.entryMode() === 'global') {
      const r = this.globalRow();
      return this.rowComplete(r) && this.rowSum(r) === 0;
    }
    const filled = this.rows().filter((r) => !this.rowEmpty(r));
    return filled.length > 0 && filled.every((r) => this.rowComplete(r) && this.rowSum(r) === 0);
  }

  // Table déjà validée à l'ouverture (correction) : Entrée passe d'une case
  // à l'autre sans rien enregistrer ; seul « Enregistrer les corrections »
  // enregistre. Sinon, en voulant aller de N à S, on enregistrait aussitôt.
  private autoSaveAllowed(): boolean {
    return !this.validatedAtLoad && this.canSave() && !this.saving();
  }
  private validatedAtLoad = false;

  // ---------------------------------------------------------------- sauvegarde

  private handPayload(row: Row): Partial<Hand> {
    return {
      hand_number: row.hand_number,
      taker_seat: row.taker || null,
      score_n: this.num(row.scores.N),
      score_s: this.num(row.scores.S),
      score_e: this.num(row.scores.E),
      score_o: this.num(row.scores.O),
    };
  }

  // Enregistre la grille (création / mise à jour / suppression des donnes)
  // puis valide la table. Une table déjà validée reste validée : c'est le
  // chemin « corriger une erreur de saisie ».
  // Nombre de scores à zéro saisis pour de vrai (sièges occupés).
  private zeroCount(): number {
    if (this.entryMode() === 'global') {
      return this.activeSeats().filter((s) => this.num(this.globalRow().scores[s]) === 0).length;
    }
    let n = 0;
    for (const row of this.rows()) {
      if (this.rowEmpty(row)) continue;
      n += this.activeSeats().filter((s) => this.num(row.scores[s]) === 0).length;
    }
    return n;
  }

  save(auto = false): void {
    if (!this.canSave() || this.saving()) return;
    // Plusieurs 0 d'affilée trahissent souvent une case oubliée : on demande
    // confirmation plutôt que d'enregistrer un résultat douteux.
    const zeros = this.zeroCount();
    if (zeros >= 2) {
      const ok = confirm(
        `${zeros} score(s) à 0 sur cette table.\n\n` +
          'Est-ce bien le résultat à enregistrer ?'
      );
      if (!ok) return;
    }
    const existing = this.table()?.hands ?? [];
    const rid = this.roundId();
    const tn = this.tableNumber();

    const wanted: Row[] =
      this.entryMode() === 'global'
        ? [{ ...this.globalRow(), hand_number: 1 }]
        : this.rows().filter((r) => !this.rowEmpty(r));

    const ops: (() => ReturnType<typeof of>)[] = [];
    const byNumber = new Map(existing.map((h) => [h.hand_number, h]));
    for (const row of wanted) {
      const h = byNumber.get(row.hand_number);
      const payload = this.handPayload(row);
      if (h) {
        ops.push(() => this.api.updateHand(h.id, payload) as unknown as ReturnType<typeof of>);
        byNumber.delete(row.hand_number);
      } else {
        ops.push(() => this.api.addHand(rid, tn, payload) as unknown as ReturnType<typeof of>);
      }
    }
    for (const h of byNumber.values()) {
      ops.push(() => this.api.deleteHand(h.id) as unknown as ReturnType<typeof of>);
    }

    this.saving.set(true);
    from(ops)
      .pipe(
        concatMap((op) => op()),
        toArray(),
        concatMap(() => this.api.validateTable(rid, tn))
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          const next = this.nextTable();
          this.snack.open(
            auto && next
              ? `Table ${tn} validée — table ${next}`
              : `Table ${tn} validée`,
            'Fermer',
            { duration: 2500 }
          );
          // Validation par Entrée : on passe à la table suivante. Le curseur
          // revenait sur Nord de la table validée : en tapant le premier
          // score de la table suivante, on l'écrasait et une Entrée la
          // revalidait avec une valeur fausse (retour du 2026-12-10).
          if (auto && next) {
            this.router.navigate(['/rounds', rid, 'tables', next]);
            return;
          }
          this.loadAll();
        },
        error: (err) => {
          this.saving.set(false);
          this.snack.open(err?.error?.error || 'Erreur d’enregistrement', 'Fermer', {
            duration: 4000,
          });
          this.loadAll();
        },
      });
  }
}
