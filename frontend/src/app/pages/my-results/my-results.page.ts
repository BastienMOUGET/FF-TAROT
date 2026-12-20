import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';

import { ApiService } from '../../core/api.service';
import { ChallengeRanking, RankingDetail, RoundRanking, Soiree } from '../../core/api.types';

type SoireePlayer = Soiree['players'][number];

interface RoundLine {
  number: number;
  table: number;
  seat: string;
  score: number | null;
  place: number;
  ranked: number;
  validated: boolean;
}

const KEY = 'pabb90.mes-resultats.joueur';

// Sans accents ni majuscules, pour chercher « lefevre » comme « LEFÈVRE ».
function norm(s: string | null | undefined): string {
  return (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// « Mes résultats » sur le téléphone d'un joueur (demande du 2026-12-20) :
// QR code de l'affichette, sans compte. Le joueur cherche son nom ou son
// numéro de licence parmi les joueurs de la soirée ; le téléphone le retient
// pour les fois suivantes. Il voit ses points et sa place à chaque manche,
// son total et sa place au tournoi, ses points et sa place au Challenge, et
// peut afficher les classements complets. Lecture seule : les mêmes
// classements que ceux du PC.
@Component({
  selector: 'app-my-results',
  template: `
    <div class="wrap">
      @if (error(); as e) {
        <p class="banner err">{{ e }}</p>
      }
      @if (soiree(); as s) {
        <header>
          <div class="title">Mes résultats</div>
          <div class="sub">
            {{ s.kind === 'challenge' ? 'Challenge ' + s.tournament_name + ' — ' + s.label : s.tournament_name }}
          </div>
        </header>

        @if (me(); as p) {
          <div class="who">
            <span class="name">{{ p.name }} {{ p.firstname }}</span>
            <button type="button" class="link" (click)="forget()">Ce n'est pas moi</button>
          </div>

          <section class="card">
            <h2>Ce soir</h2>
            @if (lines().length === 0) {
              <p class="muted">Pas encore de manche pour vous.</p>
            } @else {
              <table class="rounds">
                <thead><tr><th>Manche</th><th>Table</th><th class="num">Points</th><th class="num">Place</th></tr></thead>
                <tbody>
                  @for (l of lines(); track l.number) {
                    <tr>
                      <td>{{ l.number }}</td>
                      <td>{{ l.table }} <span class="seat" [attr.data-seat]="l.seat">{{ l.seat }}</span></td>
                      @if (l.score === null) {
                        <td class="num muted" colspan="2">à saisir</td>
                      } @else {
                        <td class="num" [class.neg]="l.score < 0">{{ fmt(l.score) }}</td>
                        <td class="num">{{ ord(l.place) }}<small> / {{ l.ranked }}</small>@if (!l.validated) {<span class="prov" title="Table pas encore confirmée par l'organisateur">*</span>}</td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
              @if (hasProvisional()) {
                <p class="note">* table pas encore confirmée par l'organisateur : points et place provisoires.</p>
              }
            }
            <div class="total">
              @if (myRank(); as r) {
                <div><span class="lbl">Total de la soirée</span> <b [class.neg]="+r.total < 0">{{ fmt(+r.total) }}</b></div>
                <div><span class="lbl">Place au tournoi</span> <b>{{ ord(r.place) }}</b> <small>sur {{ detail()?.ranking?.length }}</small></div>
              } @else {
                <p class="muted">Le classement du tournoi s'affiche dès la première table confirmée.</p>
              }
            </div>
            <button type="button" class="more" (click)="showTournament.set(!showTournament())">
              {{ showTournament() ? 'Masquer' : 'Voir' }} le classement du tournoi
            </button>
            @if (showTournament()) {
              <ol class="full">
                @for (e of detail()?.ranking ?? []; track e.player_id) {
                  <li [class.mine]="e.player_id === p.id">
                    <span class="pl">{{ e.place }}</span>
                    <span class="nm">{{ e.name }} {{ e.firstname }}</span>
                    <span class="pt" [class.neg]="+e.total < 0">{{ fmt(+e.total) }}</span>
                  </li>
                } @empty {
                  <li class="muted">Pas encore de classement.</li>
                }
              </ol>
            }
          </section>

          @if (s.kind === 'challenge') {
            <section class="card">
              <h2>Challenge {{ s.tournament_name }}</h2>
              @if (challenge(); as c) {
                @if (myChallenge(); as m) {
                  <div class="total">
                    <div><span class="lbl">Points Challenge</span> <b>{{ fmt(m.points) }}</b></div>
                    <div><span class="lbl">Place</span> <b>{{ ord(m.place) }}</b> <small>sur {{ c.ranking.length }}</small></div>
                    <div><span class="lbl">Tournois joués</span> <b>{{ m.sub_tournaments_played }}</b> <small>sur {{ c.sub_tournaments.length }} comptés</small></div>
                  </div>
                } @else {
                  <p class="muted">Vous n'avez pas encore de points dans ce Challenge.</p>
                }
                @if (tonightPending()) {
                  <p class="note">Le tournoi de ce soir sera compté dans le Challenge quand il sera terminé.</p>
                }
                <button type="button" class="more" (click)="showChallenge.set(!showChallenge())">
                  {{ showChallenge() ? 'Masquer' : 'Voir' }} le classement du Challenge
                </button>
                @if (showChallenge()) {
                  <ol class="full">
                    @for (e of c.ranking; track e.player_id) {
                      <li [class.mine]="e.player_id === p.id">
                        <span class="pl">{{ e.place }}</span>
                        <span class="nm">{{ e.name }} {{ e.firstname }}</span>
                        <span class="pt">{{ fmt(e.points) }}</span>
                      </li>
                    } @empty {
                      <li class="muted">Aucun tournoi terminé pour l'instant.</li>
                    }
                  </ol>
                }
              } @else {
                <p class="muted">Chargement…</p>
              }
            </section>
          }

          <button type="button" class="refresh" (click)="load()" [disabled]="loading()">
            {{ loading() ? 'Mise à jour…' : 'Actualiser' }}
          </button>
          @if (updatedAt(); as u) {
            <p class="stamp">Mis à jour à {{ u }} · actualisé toutes les minutes</p>
          }
        } @else {
          <section class="card">
            <h2>Qui êtes-vous ?</h2>
            @if (forgotten()) {
              <p class="note">Le joueur retenu sur ce téléphone ne joue pas ce soir.</p>
            }
            <label class="lbl" for="q">Votre nom ou votre numéro de licence</label>
            <input id="q" class="q" type="search" autocomplete="off" [value]="query()"
                   (input)="query.set($any($event.target).value)" placeholder="ex. : Dupont ou 1080036" />
            @if (query().trim()) {
              <ul class="matches">
                @for (m of matches(); track m.id) {
                  <li><button type="button" (click)="choose(m)">{{ m.name }} {{ m.firstname }}</button></li>
                } @empty {
                  <li class="muted">Aucun joueur de ce soir ne correspond.</li>
                }
              </ul>
            } @else {
              <p class="muted small">{{ s.players.length }} joueurs ce soir.</p>
            }
          </section>
        }
      } @else if (!error()) {
        <p class="muted">Chargement…</p>
      }
    </div>
  `,
  styles: `
    :host { display: block; background: #f3f5f9; min-height: 100vh; }
    .wrap { max-width: 520px; margin: 0 auto; padding: 12px 12px 40px; font-size: 16px; color: #1c2333; font-family: system-ui, 'Segoe UI', Roboto, Arial, sans-serif; }
    header { margin: 4px 0 12px; }
    .title { font-size: 1.35em; font-weight: 700; }
    .sub { color: #5b6478; font-size: .9em; }
    .who { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
    .who .name { font-size: 1.15em; font-weight: 700; }
    .card { background: #fff; border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
    h2 { font-size: 1.05em; margin: 2px 0 8px; color: #1565c0; }
    table.rounds { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
    .rounds th { text-align: left; font-size: .8em; color: #5b6478; font-weight: 600; padding: 4px 2px; border-bottom: 1px solid #e3e7ee; }
    .rounds td { padding: 8px 2px; border-bottom: 1px solid #eef0f4; }
    .num { text-align: right; }
    .seat { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 5px; font-weight: 700; font-size: .8em; margin-left: 4px; }
    .seat[data-seat='N'] { background: #ffb74d; color: #4e342e; }
    .seat[data-seat='S'] { background: #4fc3f7; color: #01579b; }
    .seat[data-seat='E'] { background: #ff8a65; color: #4e342e; }
    .seat[data-seat='O'] { background: #aed581; color: #33691e; }
    .prov { color: #b26a00; font-weight: 700; }
    .rounds th.num { text-align: right; }
    .total { margin-top: 10px; display: grid; gap: 4px; }
    .total > div { display: flex; align-items: baseline; gap: 6px; }
    .total .lbl { flex: 1; }
    .total .lbl, label.lbl { color: #5b6478; font-size: .9em; }
    .total b { font-size: 1.15em; }
    .neg { color: #c62828; }
    small { color: #5b6478; }
    .note { color: #8a4b00; background: #fff3e0; border-radius: 6px; padding: 6px 8px; font-size: .85em; margin: 8px 0 0; }
    .more { display: block; width: 100%; margin-top: 10px; padding: 10px; border-radius: 8px; border: 1px solid #1565c0; background: #fff; color: #1565c0; font-size: .95em; }
    ol.full { list-style: none; padding: 0; margin: 8px 0 0; font-variant-numeric: tabular-nums; }
    .full li { display: flex; gap: 8px; padding: 6px 4px; border-bottom: 1px solid #eef0f4; }
    .full li.mine { background: #e3f2fd; font-weight: 700; border-radius: 6px; }
    .full .pl { width: 28px; text-align: right; color: #5b6478; }
    .full .nm { flex: 1; }
    .refresh { display: block; width: 100%; padding: 14px; font-size: 1.05em; border-radius: 10px; border: none; background: #1565c0; color: #fff; font-weight: 700; }
    .refresh:disabled { opacity: .6; }
    .stamp { text-align: center; color: #5b6478; font-size: .8em; margin-top: 8px; }
    .link { background: none; border: none; color: #1565c0; font-size: .9em; padding: 4px 0; }
    .q { width: 100%; box-sizing: border-box; font: inherit; font-size: 1.1em; padding: 12px; border: 1px solid #90a4c8; border-radius: 8px; margin: 4px 0 8px; }
    ul.matches { list-style: none; padding: 0; margin: 0; }
    .matches button { display: block; width: 100%; text-align: left; font: inherit; padding: 12px; margin-bottom: 6px; border-radius: 8px; border: 1px solid #cfd6e4; background: #f8fafc; }
    .banner { padding: 10px 12px; border-radius: 8px; margin: 0 0 12px; }
    .banner.err { background: #ffebee; color: #b71c1c; }
    .muted { color: #5b6478; }
    .small { font-size: .88em; }
  `,
})
export class MyResultsPage implements OnInit, OnDestroy {
  private api = inject(ApiService);

  soiree = signal<Soiree | null>(null);
  error = signal<string | null>(null);
  loading = signal(false);
  updatedAt = signal<string | null>(null);
  query = signal('');
  meId = signal<number | null>(null);
  forgotten = signal(false);
  detail = signal<RankingDetail | null>(null);
  roundRankings = signal<RoundRanking[]>([]);
  challenge = signal<ChallengeRanking | null>(null);
  showTournament = signal(false);
  showChallenge = signal(false);
  private timer: ReturnType<typeof setInterval> | null = null;

  me = computed<SoireePlayer | null>(() => {
    const id = this.meId();
    return this.soiree()?.players.find((p) => p.id === id) ?? null;
  });

  matches = computed<SoireePlayer[]>(() => {
    const q = norm(this.query());
    if (!q) return [];
    const players = this.soiree()?.players ?? [];
    return players
      .filter((p) => {
        const n = norm(p.name);
        const f = norm(p.firstname);
        return n.startsWith(q) || f.startsWith(q) || `${n} ${f}`.startsWith(q) || `${f} ${n}`.startsWith(q) || (!!p.licence && p.licence.startsWith(q));
      })
      .slice(0, 12);
  });

  lines = computed<RoundLine[]>(() => {
    const id = this.meId();
    const out: RoundLine[] = [];
    for (const rr of this.roundRankings()) {
      const e = rr.ranking.find((x) => x.player_id === id);
      if (!e) continue;
      out.push({
        number: rr.round_number,
        table: e.table_number,
        seat: e.seat,
        score: e.score,
        place: e.place,
        ranked: rr.ranking.filter((x) => x.place > 0).length,
        validated: e.validated,
      });
    }
    return out.sort((a, b) => a.number - b.number);
  });

  hasProvisional = computed(() => this.lines().some((l) => l.score !== null && !l.validated));
  myRank = computed(() => this.detail()?.ranking.find((e) => e.player_id === this.meId()) ?? null);
  myChallenge = computed(() => this.challenge()?.ranking.find((e) => e.player_id === this.meId()) ?? null);
  tonightPending = computed(() => {
    const s = this.soiree();
    return !!s && !!this.challenge()?.pending?.some((p) => p.id === s.sub_tournament_id);
  });

  ngOnInit(): void {
    try {
      const v = Number(localStorage.getItem(KEY));
      if (v) this.meId.set(v);
    } catch {
      /* stockage indisponible : il faudra se choisir à chaque visite */
    }
    this.load();
    // Actualisation toutes les minutes, seulement page visible et joueur choisi.
    this.timer = setInterval(() => {
      if (this.me() && document.visibilityState === 'visible' && !this.loading()) this.load();
    }, 60000);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  load(): void {
    this.loading.set(true);
    this.api
      .soiree()
      .pipe(
        switchMap((s) => {
          this.soiree.set(s);
          this.error.set(null);
          const id = this.meId();
          if (id && !s.players.some((p) => p.id === id)) {
            // Joueur retenu absent ce soir : on le redemande.
            this.meId.set(null);
            this.forgotten.set(true);
          }
          if (!this.meId()) return of(null);
          return forkJoin({
            detail: this.api.rankingDetail(s.sub_tournament_id),
            challenge: s.kind === 'challenge' ? this.api.challengeRanking(s.tournament_id).pipe(catchError(() => of(null))) : of(null),
          }).pipe(
            switchMap(({ detail, challenge }) =>
              forkJoin({
                detail: of(detail),
                challenge: of(challenge),
                rounds: detail.rounds.length ? forkJoin(detail.rounds.map((r) => this.api.roundRanking(r.id))) : of([] as RoundRanking[]),
              })
            )
          );
        })
      )
      .subscribe({
        next: (r) => {
          if (r) {
            this.detail.set(r.detail);
            this.challenge.set(r.challenge);
            this.roundRankings.set(r.rounds);
            this.updatedAt.set(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
          }
          this.loading.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.loading.set(false);
          this.error.set(
            err.status === 404
              ? "Aucun tournoi en cours : les résultats s'affichent dès que le tirage au sort de la soirée est fait."
              : err.status === 0
                ? 'Le PC ne répond pas : vérifiez que le téléphone est bien connecté au Wi-Fi de la salle, puis « Actualiser ».'
                : 'Résultats indisponibles pour le moment.'
          );
        },
      });
  }

  choose(p: SoireePlayer): void {
    this.meId.set(p.id);
    this.forgotten.set(false);
    this.query.set('');
    try {
      localStorage.setItem(KEY, String(p.id));
    } catch {
      /* pas de stockage : valable pour cette visite */
    }
    this.load();
  }

  forget(): void {
    this.meId.set(null);
    this.detail.set(null);
    this.roundRankings.set([]);
    this.challenge.set(null);
    this.showTournament.set(false);
    this.showChallenge.set(false);
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* rien à effacer */
    }
  }

  fmt(n: number | string | null | undefined): string {
    const v = Number(n ?? 0);
    return v.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  }

  ord(n: number): string {
    return n === 1 ? '1er' : `${n}e`;
  }
}
