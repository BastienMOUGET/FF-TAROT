import { Component, computed, signal } from '@angular/core';

import { CONTRACT_LABEL, Contract } from '../../src/app/shared/tarot-score';
import {
  DonneRow, SEATS, Seat, donneComplete, donneResult, donneScore, donneSummary, emptyDonne, signed, takerPoints,
} from '../../src/app/shared/donne';
import { DonneEditor, DonnePlayer } from '../../src/app/shared/donne-editor';
import {
  GROUP_STORE, Group, Member, emptyGroup, groupFile, intlPhone, inviteText, newMemberId, parseGroupFile, parseVcf, planLabel,
  smsLink, waLink, dateLabel,
} from '../../src/app/shared/groupe';
import {
  EVENING_STORE, Evening, EveningTable, ResultMsg, TableInvite, drawTables, eveningRanking, namesArray, newId, parseHash,
  resultLink, rowsTotals, tableLink,
} from '../../src/app/shared/soiree';
import { QrCode } from '../../src/app/shared/qr-code';

// Tarot Plus, marqueur de tarot autonome : tarot à 4, ou à 3 avec un Relais fixe en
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
  // Table d'une soirée (étape 2) : `remote` = partie reçue par un lien, son
  // résultat est à renvoyer à l'organisateur ; sinon partie jouée sur le
  // téléphone de l'organisateur, comptée directement.
  ev?: { id: string; table: number; title: string; remote: boolean };
}
type View = 'home' | 'setup' | 'game' | 'summary' | 'group' | 'evening';

// Sélecteur de contacts du téléphone (Chrome sur Android) : absent ailleurs.
interface ContactsApi {
  select(props: string[], opts: { multiple: boolean }): Promise<{ name?: string[]; tel?: string[] }[]>;
}

function nowTitle(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `Partie du ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} à ${p(d.getHours())}h${p(d.getMinutes())}`;
}

@Component({
  selector: 'mq-root',
  imports: [DonneEditor, QrCode],
  template: `
    <div class="wrap">
      @switch (view()) {
        @case ('home') {
          <header class="brand">
            <img src="icon.svg" alt="" />
            <div>
              <h1>Tarot Plus</h1>
              <p class="sub">Le marqueur de tarot · barème FFT, à 4 ou à 3 avec Relais</p>
            </div>
          </header>
          @if (homeMsg()) { <p class="banner">{{ homeMsg() }}</p> }
          <button type="button" class="primary" (click)="newGame()">Nouvelle partie</button>
          <!-- Groupe de joueurs : organiser une soirée (étape 1). -->
          <button type="button" class="card group-card" (click)="openGroup()">
            <b>{{ group().name || 'Mon groupe de joueurs' }}</b>
            <span class="muted">
              @if (group().members.length === 0) {
                Liste des joueurs intéressés, invitations par WhatsApp ou SMS
              } @else {
                {{ group().members.length }} joueur{{ group().members.length > 1 ? 's' : '' }} · {{ availableCount() }} disponible{{ availableCount() > 1 ? 's' : '' }}
              }
            </span>
          </button>
          @if (evenings().length > 0) {
            <h2>Soirées</h2>
            @for (e of evenings(); track e.id) {
              <button type="button" class="card group-card" (click)="openEvening(e.id)">
                <b>{{ e.title }}</b>
                <span class="muted">{{ e.tables.length }} table{{ e.tables.length > 1 ? 's' : '' }} · {{ tablesDone(e) }} avec résultat</span>
              </button>
            }
          }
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
            Développé par Bastien MOUGET avec la collaboration de Christian CLAUDE
            pour le club « Le Petit Au Bout Belfortain ».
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
          @if (group().members.length > 0) {
            <!-- Joueurs du groupe : un appui place le joueur à la première
                 place libre, un second l'en retire. -->
            <div class="label">Joueurs du groupe (disponibles d'abord)</div>
            <div class="pick">
              @for (m of pickList(); track m.id) {
                <button type="button" [class.on]="seated(m.name)" [class.dispo]="m.available" (click)="pick(m.name)">{{ m.name }}</button>
              }
            </div>
          }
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
              <button type="button" class="link" (click)="back(g)">{{ g.ev && !g.ev.remote ? '‹ Soirée' : '‹ Parties' }}</button>
              <h1>{{ g.title }}</h1>
            </header>
            @if (g.ev?.remote) {
              <p class="banner">Table {{ g.ev!.table }} de « {{ g.ev!.title }} ». À la fin, « Fin de partie » puis « Envoyer le résultat à l'organisateur ».</p>
            }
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

        @case ('group') {
          <header class="top">
            <button type="button" class="link" (click)="view.set('home')">‹ Parties</button>
            <h1>Mon groupe de joueurs</h1>
          </header>
          <label class="label" for="gname">Nom du groupe</label>
          <input id="gname" class="field" placeholder="ex. Tarot du vendredi" [value]="group().name"
                 (change)="setGroup({ name: $any($event.target).value.trim() })" />

          <!-- 1. Les joueurs -->
          <h2>Joueurs ({{ group().members.length }})</h2>
          @if (group().members.length > 0) {
            <p class="muted small">Case verte : disponible pour la prochaine soirée. Touchez un nom pour le modifier.</p>
            <div class="card">
              @for (m of group().members; track m.id) {
                @if (editId() === m.id) {
                  <div class="member-edit">
                    <input class="field" [value]="m.name" #en placeholder="Nom" />
                    <input class="field" [value]="m.phone" #ep type="tel" placeholder="Portable" />
                    <div class="row-actions">
                      <button type="button" class="link danger" (click)="removeMember(m)">Retirer du groupe</button>
                      <button type="button" class="use" (click)="saveMember(m.id, en.value, ep.value)">OK</button>
                    </div>
                  </div>
                } @else {
                  <div class="member">
                    <button type="button" class="dispo-box" [class.on]="m.available" (click)="toggleAvailable(m.id)"
                            [attr.aria-label]="m.name + (m.available ? ' disponible' : ' non coché')">{{ m.available ? '✓' : '' }}</button>
                    <button type="button" class="member-name" (click)="editId.set(m.id)">
                      <b>{{ m.name }}</b>
                      <span class="muted">{{ m.phone || 'pas de portable' }}</span>
                    </button>
                    @if (intl(m.phone); as num) {
                      <a class="wa" [href]="wa(num)" target="_blank" rel="noopener" [attr.aria-label]="'WhatsApp à ' + m.name">WhatsApp</a>
                    }
                  </div>
                }
              }
            </div>
          } @else {
            <p class="muted">Ajoutez les joueurs intéressés : leur nom et, si possible, leur portable.</p>
          }
          <div class="card add-member">
            <input class="field" #nn placeholder="Nom du joueur" (keydown.enter)="np.focus()" />
            <input class="field" #np type="tel" placeholder="Portable (facultatif)"
                   (keydown.enter)="addMember(nn.value, np.value); nn.value = ''; np.value = ''; nn.focus()" />
            <button type="button" class="use" (click)="addMember(nn.value, np.value); nn.value = ''; np.value = ''">Ajouter</button>
          </div>
          @if (contactsApi) {
            <button type="button" class="secondary" (click)="fromContacts()">Ajouter depuis les contacts du téléphone</button>
          }
          <!-- Fiches de contacts (.vcf) : iPhone (Safari ne donne pas accès
               aux contacts) et tout téléphone qui exporte ses contacts. -->
          <label class="secondary btn file-btn">
            Importer des contacts (fichier .vcf)
            <input type="file" accept=".vcf,text/vcard,text/x-vcard" multiple hidden (change)="importVcf($event)" />
          </label>
          <p class="muted small">
            Sur iPhone : app Contacts › touchez un contact (ou sélectionnez-en
            plusieurs) › Partager › Enregistrer dans Fichiers, puis ce bouton.
          </p>
          @if (vcfPick(); as list) {
            <div class="card vcf">
              <div class="vcf-head">
                <b>{{ list.length }} contact{{ list.length > 1 ? 's' : '' }} lu{{ list.length > 1 ? 's' : '' }}</b>
                <span>
                  <button type="button" class="link" (click)="vcfAll(true)">Tout cocher</button>
                  ·
                  <button type="button" class="link" (click)="vcfAll(false)">Tout décocher</button>
                </span>
              </div>
              @for (c of list; track $index; let i = $index) {
                <label class="vcf-row" [class.dup]="c.dup">
                  <input type="checkbox" [checked]="c.on" [disabled]="c.dup" (change)="vcfToggle(i)" />
                  <span class="vcf-name">
                    <b>{{ c.name }}</b>
                    <span class="muted">{{ c.dup ? c.why : (c.phone || 'pas de portable') }}</span>
                  </span>
                </label>
              }
              <div class="row-actions">
                <button type="button" class="link" (click)="vcfPick.set(null)">Annuler</button>
                <button type="button" class="use" [disabled]="vcfCount() === 0" (click)="vcfAdd()">Ajouter ({{ vcfCount() }})</button>
              </div>
            </div>
          }
          @if (groupMsg()) { <p class="muted center">{{ groupMsg() }}</p> }

          <!-- 2. L'invitation -->
          <h2>Inviter à une soirée</h2>
          <div class="card">
            <div class="two">
              <div>
                <label class="label" for="gdate">Date</label>
                <input id="gdate" class="field" type="date" [value]="group().date" (change)="setGroup({ date: $any($event.target).value })" />
              </div>
              <div>
                <label class="label" for="gtime">Heure</label>
                <input id="gtime" class="field" type="time" [value]="group().time" (change)="setGroup({ time: $any($event.target).value })" />
              </div>
            </div>
            <label class="label" for="gplace">Lieu</label>
            <input id="gplace" class="field" placeholder="ex. chez Paul, au club…" [value]="group().place" (change)="setGroup({ place: $any($event.target).value })" />
            <label class="label" for="gnote">Petit mot (facultatif)</label>
            <textarea id="gnote" class="field" rows="2" [value]="group().note" (change)="setGroup({ note: $any($event.target).value })"></textarea>
            <div class="label">Message</div>
            <pre class="preview">{{ invite() }}</pre>
          </div>
          <a class="primary btn" [href]="wa(null)" target="_blank" rel="noopener">Envoyer dans WhatsApp</a>
          @if (phones().length > 0) {
            <a class="secondary btn" [href]="sms()">SMS aux {{ phones().length }} joueur{{ phones().length > 1 ? 's' : '' }} avec portable</a>
          }
          @if (canShare) {
            <button type="button" class="secondary" (click)="shareInvite()">Autre application…</button>
          }
          <p class="muted small">
            WhatsApp demande à qui l'envoyer : choisissez le groupe du tarot.
            Pour recueillir les réponses, un sondage WhatsApp convient très bien
            (trombone › Sondage). Cochez ensuite ici les joueurs disponibles.
          </p>

          <!-- 3. Les disponibles -->
          <h2>Disponibles</h2>
          <div class="card">
            <p class="m0">{{ plan() }}</p>
            @if (availableCount() === 3 || availableCount() === 4) {
              <button type="button" class="primary" (click)="gameWithAvailable()">Nouvelle partie avec les disponibles</button>
            } @else if (availableCount() > 4) {
              <button type="button" class="primary" (click)="prepareEvening()">Préparer la soirée : tirage des tables</button>
              <p class="muted small">Chaque table reçoit sa partie par un QR code ou un lien WhatsApp, et vous renvoie son résultat : le classement de la soirée se fait sur ce téléphone.</p>
            }
            @if (availableCount() > 0) {
              <button type="button" class="link" (click)="clearAvailable()">Tout décocher (nouvelle soirée)</button>
            }
          </div>

          <!-- Sauvegarde -->
          <h2>Sauvegarde</h2>
          <p class="muted small">La liste et les numéros restent dans ce téléphone. Un fichier de sauvegarde permet de changer de téléphone ou de passer la main.</p>
          <button type="button" class="secondary" [disabled]="group().members.length === 0" (click)="exportGroup()">Enregistrer le groupe (fichier)</button>
          <label class="secondary btn file-btn">
            Charger un groupe (fichier)
            <input type="file" accept=".json,application/json" hidden (change)="importGroup($event)" />
          </label>
        }

        @case ('evening') {
          @if (evening(); as e) {
            <header class="top">
              <button type="button" class="link" (click)="view.set('home')">‹ Accueil</button>
              <h1>{{ e.title }}</h1>
            </header>
            @if (eveningMsg()) { <p class="banner">{{ eveningMsg() }}</p> }
            @if (e.waiting.length > 0) {
              <p class="muted">En attente (pas de place) : {{ e.waiting.join(', ') }}</p>
            }
            @for (t of e.tables; track t.no) {
              @let st = tableState(e, t);
              <div class="card etable">
                <div class="et-head">
                  <b>Table {{ t.no }}</b>
                  <span class="chip" [attr.data-st]="st.kind">{{ st.label }}</span>
                </div>
                <div class="et-names">
                  @for (s of seats; track s) {
                    <span><span class="seat sm" [attr.data-seat]="s">{{ s }}</span>{{ t.names[s] }}
                      @if (st.totals) { <b [class.neg]="st.totals[s] < 0">{{ signed(st.totals[s]) }}</b> }
                    </span>
                  }
                </div>
                <div class="et-actions">
                  @if (st.kind === 'local') {
                    <button type="button" class="use" (click)="open(t.gameId!)">Ouvrir la partie</button>
                  } @else if (st.kind === 'todo') {
                    <button type="button" class="use" (click)="playHere(e, t)">Jouer ici</button>
                    <button type="button" class="ghost" (click)="shareTable.set(shareTable() === t.no ? null : t.no)">Envoyer à la table</button>
                  } @else if (st.kind === 'received') {
                    <button type="button" class="ghost" (click)="shareTable.set(shareTable() === t.no ? null : t.no)">Renvoyer la partie</button>
                  }
                </div>
                @if (shareTable() === t.no) {
                  <div class="qr-box">
                    <app-qr-code [value]="tableUrl(e, t)" [size]="240" />
                    <p class="muted small">Le téléphone de la table scanne ce QR code avec son appareil photo : la partie s'ouvre, joueurs placés.</p>
                    <a class="secondary btn" [href]="tableWa(e, t)" target="_blank" rel="noopener">Envoyer le lien par WhatsApp</a>
                    @if (canShare) {
                      <button type="button" class="secondary" (click)="shareTableLink(e, t)">Autre application…</button>
                    }
                  </div>
                }
              </div>
            }
            @if (!eveningStarted(e)) {
              <button type="button" class="secondary" (click)="redraw(e)">Nouveau tirage au sort</button>
            }

            <h2>Classement de la soirée</h2>
            @if (eveningRank().length > 0) {
              <div class="card">
                @for (r of eveningRank(); track r.name) {
                  <div class="player">
                    <span class="place">{{ r.place }}</span>
                    <span class="pname">{{ r.name }} <span class="muted small">· table {{ r.table }}</span></span>
                    <span class="ptot" [class.neg]="r.total < 0">{{ signed(r.total) }}</span>
                  </div>
                }
                <p class="muted small">{{ tablesDone(e) }} table{{ tablesDone(e) > 1 ? 's' : '' }} sur {{ e.tables.length }} avec des donnes.</p>
              </div>
              <button type="button" class="primary" (click)="shareEvening(e)">Partager le classement</button>
              @if (shareMsg()) { <p class="muted center">{{ shareMsg() }}</p> }
            } @else {
              <p class="muted">Les résultats s'ajoutent au fur et à mesure : tables jouées sur ce téléphone, ou résultats reçus des autres tables.</p>
            }
            <button type="button" class="link danger" (click)="removeEvening(e)">Supprimer la soirée</button>
          }
        }

        @case ('summary') {
          @if (game(); as g) {
            <header class="top">
              <button type="button" class="link" (click)="back(g)">{{ g.ev && !g.ev.remote ? '‹ Soirée' : '‹ Parties' }}</button>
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
            @if (g.ev?.remote) {
              <!-- Table d'une soirée : le résultat repart chez l'organisateur. -->
              <a class="primary btn" [href]="resultWa()" target="_blank" rel="noopener">Envoyer le résultat à l'organisateur (WhatsApp)</a>
              @if (canShare) {
                <button type="button" class="secondary" (click)="shareResultLink()">Envoyer par une autre application…</button>
              }
              <button type="button" class="secondary" (click)="showResultQr.set(!showResultQr())">{{ showResultQr() ? 'Masquer le QR code' : 'Montrer un QR code à l\\'organisateur' }}</button>
              @if (showResultQr()) {
                <div class="card qr-box">
                  <app-qr-code [value]="resultUrl()" [size]="260" />
                  <p class="muted small">L'organisateur le scanne avec l'appareil photo de son téléphone.</p>
                </div>
              }
            } @else if (g.ev) {
              <button type="button" class="primary" (click)="openEvening(g.ev.id)">Retour à la soirée</button>
            }
            <button type="button" [class]="g.ev ? 'secondary' : 'primary'" (click)="share()">Partager le résultat</button>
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
    this.showResultQr.set(false);
    this.homeMsg.set('');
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

  // ---------- soirées à plusieurs tables (étape 2)
  evenings = signal<Evening[]>(this.loadEvenings());
  currentEvening = signal<string | null>(null);
  evening = computed(() => this.evenings().find((e) => e.id === this.currentEvening()) ?? null);
  shareTable = signal<number | null>(null);
  eveningMsg = signal('');
  homeMsg = signal('');
  showResultQr = signal(false);
  // Adresse du marqueur, base des liens de table et de résultat.
  private readonly base = location.origin + location.pathname;

  constructor() {
    // Lien d'une table ou d'un résultat : ouvert depuis WhatsApp, un QR code…
    this.handleHash();
    window.addEventListener('hashchange', () => this.handleHash());
  }

  private rowsOf(g: Game): number[][] {
    return g.rows.filter(donneComplete).map((r) => SEATS.map((s) => donneScore(r, s)));
  }
  private localGame(t: EveningTable): Game | null {
    return t.gameId ? this.games().find((g) => g.id === t.gameId) ?? null : null;
  }
  private tableRows(t: EveningTable): number[][] | null {
    const g = this.localGame(t);
    if (g) return this.rowsOf(g);
    return t.result?.rows ?? null;
  }
  tableState(_e: Evening, t: EveningTable): { kind: 'todo' | 'local' | 'received'; label: string; totals: Record<Seat, number> | null } {
    const rows = this.tableRows(t);
    const n = rows?.length ?? 0;
    const totals = n > 0 ? rowsTotals(rows!) : null;
    if (this.localGame(t)) return { kind: 'local', label: `Jouée ici · ${n} donne${n > 1 ? 's' : ''}`, totals };
    if (t.result) return { kind: 'received', label: `Résultat reçu · ${n} donne${n > 1 ? 's' : ''}`, totals };
    return { kind: 'todo', label: 'À jouer', totals: null };
  }
  tablesDone(e: Evening): number {
    return e.tables.filter((t) => (this.tableRows(t)?.length ?? 0) > 0).length;
  }
  eveningStarted(e: Evening): boolean {
    return e.tables.some((t) => !!this.localGame(t) || !!t.result);
  }
  eveningRank = computed(() => {
    const e = this.evening();
    if (!e) return [];
    return eveningRanking(e.tables.map((t) => ({ no: t.no, relais: t.relais, names: t.names, rows: this.tableRows(t) })));
  });

  prepareEvening(): void {
    const g = this.group();
    const players = g.members.filter((m) => m.available).map((m) => m.name);
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    const when = dateLabel(g.date) || `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
    const { tables, waiting } = drawTables(players);
    const e: Evening = { id: newId(), created: new Date().toISOString(), title: `Soirée du ${when}`, tables, waiting };
    this.evenings.update((l) => [e, ...l]);
    this.saveEvenings();
    this.openEvening(e.id);
  }
  openEvening(id: string): void {
    this.currentEvening.set(id);
    this.shareTable.set(null);
    this.eveningMsg.set('');
    this.shareMsg.set('');
    this.view.set('evening');
  }
  private updateEvening(id: string, fn: (e: Evening) => Evening): void {
    this.evenings.update((l) => l.map((e) => (e.id === id ? fn(e) : e)));
    this.saveEvenings();
  }
  private setTable(eid: string, no: number, p: Partial<EveningTable>): void {
    this.updateEvening(eid, (e) => ({ ...e, tables: e.tables.map((t) => (t.no === no ? { ...t, ...p } : t)) }));
  }
  redraw(e: Evening): void {
    if (!confirm('Refaire le tirage au sort des tables ?')) return;
    const players = [...e.tables.flatMap((t) => SEATS.filter((s) => !(t.relais && s === 'N')).map((s) => t.names[s])), ...e.waiting];
    const { tables, waiting } = drawTables(players);
    this.updateEvening(e.id, (x) => ({ ...x, tables, waiting }));
    this.shareTable.set(null);
  }
  removeEvening(e: Evening): void {
    if (!confirm(`Supprimer « ${e.title} » ? Les parties jouées sur ce téléphone restent dans « Parties enregistrées ».`)) return;
    this.evenings.update((l) => l.filter((x) => x.id !== e.id));
    this.saveEvenings();
    this.view.set('home');
  }
  // La table est notée sur le téléphone de l'organisateur.
  playHere(e: Evening, t: EveningTable): void {
    const g: Game = {
      id: newId(),
      created: new Date().toISOString(),
      title: `${e.title} — Table ${t.no}`,
      relais: t.relais,
      names: { ...t.names },
      rows: [emptyDonne()],
      finished: false,
      ev: { id: e.id, table: t.no, title: e.title, remote: false },
    };
    this.games.update((l) => [g, ...l]);
    this.save();
    this.setTable(e.id, t.no, { gameId: g.id, result: null });
    this.open(g.id);
  }
  private tableInvite(e: Evening, t: EveningTable): TableInvite {
    return { v: 1, e: e.id, ti: e.title, t: t.no, r: t.relais, s: namesArray(t.names) };
  }
  tableUrl(e: Evening, t: EveningTable): string {
    return tableLink(this.base, this.tableInvite(e, t));
  }
  private tableText(e: Evening, t: EveningTable): string {
    const who = SEATS.filter((s) => !(t.relais && s === 'N')).map((s) => t.names[s]).join(', ');
    return `Table ${t.no} — ${e.title}\n${who}${t.relais ? ' (+ Relais)' : ''}\nOuvrez ce lien pour noter la partie :\n${this.tableUrl(e, t)}`;
  }
  tableWa(e: Evening, t: EveningTable): string {
    return waLink(this.tableText(e, t));
  }
  async shareTableLink(e: Evening, t: EveningTable): Promise<void> {
    try {
      await navigator.share({ title: `Table ${t.no}`, text: this.tableText(e, t) });
    } catch {
      /* partage annulé */
    }
  }
  async shareEvening(e: Evening): Promise<void> {
    const lines = [e.title, ''];
    for (const r of this.eveningRank()) lines.push(`${r.place}. ${r.name} ${signed(r.total)} (table ${r.table})`);
    lines.push('', `${this.tablesDone(e)} table(s) · barème FFT`);
    await this.shareTextOut(e.title, lines.join('\n'));
  }
  private async shareTextOut(title: string, text: string): Promise<void> {
    try {
      if (navigator.share) {
        await navigator.share({ title, text });
        this.shareMsg.set('');
        return;
      }
    } catch {
      return; // partage annulé
    }
    try {
      await navigator.clipboard.writeText(text);
      this.shareMsg.set('Copié : collez-le dans un message.');
    } catch {
      this.shareMsg.set(text);
    }
  }

  // Téléphone d'une table : résultat à renvoyer à l'organisateur.
  private resultMsg(): ResultMsg | null {
    const g = this.game();
    if (!g?.ev) return null;
    const done = g.rows.filter(donneComplete);
    return { v: 1, e: g.ev.id, t: g.ev.table, s: namesArray(g.names), d: this.rowsOf(g), k: done.map((r) => r.taker || '-').join('') };
  }
  resultUrl(): string {
    const m = this.resultMsg();
    return m ? resultLink(this.base, m) : '';
  }
  private resultText(): string {
    const g = this.game()!;
    const lines = [`Résultat de la table ${g.ev!.table} — ${g.ev!.title}`];
    for (const e of this.ranking()) if (!(g.relais && e.seat === 'N')) lines.push(`${e.place}. ${e.name} ${signed(e.total)}`);
    lines.push('', 'Pour l\'organisateur, ouvrir ce lien :', this.resultUrl());
    return lines.join('\n');
  }
  resultWa(): string {
    return this.game()?.ev ? waLink(this.resultText()) : '';
  }
  async shareResultLink(): Promise<void> {
    try {
      await navigator.share({ title: 'Résultat de la table', text: this.resultText() });
    } catch {
      /* partage annulé */
    }
  }
  back(g: Game): void {
    if (g.ev && !g.ev.remote && this.evenings().some((e) => e.id === g.ev!.id)) this.openEvening(g.ev.id);
    else this.view.set('home');
  }

  // Adresse ouverte avec « #table=… » ou « #resultat=… ».
  private handleHash(): void {
    const raw = location.hash;
    if (!/^#(table|resultat)=/.test(raw)) return;
    history.replaceState(null, '', location.pathname + location.search);
    const h = parseHash(raw);
    if (!h) {
      this.homeMsg.set('Ce lien est incomplet ou abîmé : demandez à le renvoyer.');
      this.view.set('home');
      return;
    }
    if (h.kind === 'table') this.receiveTable(h.data);
    else this.receiveResult(h.data);
  }
  private receiveTable(d: TableInvite): void {
    // Lien ouvert sur le téléphone de l'organisateur : table jouée ici.
    const ev = this.evenings().find((e) => e.id === d.e);
    const t = ev?.tables.find((x) => x.no === d.t);
    if (ev && t) {
      const g = this.localGame(t);
      if (g) this.open(g.id);
      else this.playHere(ev, t);
      return;
    }
    const existing = this.games().find((g) => g.ev?.id === d.e && g.ev.table === d.t);
    if (existing) {
      this.open(existing.id);
      return;
    }
    const names = { N: d.s[0], S: d.s[1], E: d.s[2], O: d.s[3] };
    const g: Game = {
      id: newId(),
      created: new Date().toISOString(),
      title: `${d.ti} — Table ${d.t}`,
      relais: d.r,
      names,
      rows: [emptyDonne()],
      finished: false,
      ev: { id: d.e, table: d.t, title: d.ti, remote: true },
    };
    this.games.update((l) => [g, ...l]);
    this.save();
    this.open(g.id);
  }
  private receiveResult(d: ResultMsg): void {
    const ev = this.evenings().find((e) => e.id === d.e);
    if (!ev) {
      this.homeMsg.set(`Résultat de la table ${d.t} : la soirée n'est pas sur ce téléphone. Ouvrez ce lien sur le téléphone de l'organisateur.`);
      this.view.set('home');
      return;
    }
    const t = ev.tables.find((x) => x.no === d.t);
    if (!t || namesArray(t.names).join('|') !== d.s.join('|')) {
      this.openEvening(ev.id);
      this.eveningMsg.set(`Résultat de la table ${d.t} ignoré : il ne correspond plus au tirage de cette soirée.`);
      return;
    }
    const same = t.result && JSON.stringify(t.result.rows) === JSON.stringify(d.d);
    if (this.localGame(t) && !confirm(`La table ${d.t} est notée sur ce téléphone. La remplacer par le résultat reçu (${d.d.length} donnes) ?`)) {
      this.openEvening(ev.id);
      return;
    }
    if (!same) this.setTable(ev.id, d.t, { result: { rows: d.d, takers: d.k, received: new Date().toISOString() }, gameId: null });
    this.openEvening(ev.id);
    this.eveningMsg.set(same ? `Résultat de la table ${d.t} déjà reçu.` : `Résultat de la table ${d.t} reçu : ${d.d.length} donne${d.d.length > 1 ? 's' : ''}.`);
  }
  private loadEvenings(): Evening[] {
    try {
      const v = localStorage.getItem(EVENING_STORE);
      return v ? (JSON.parse(v) as Evening[]) : [];
    } catch {
      return [];
    }
  }
  private saveEvenings(): void {
    try {
      localStorage.setItem(EVENING_STORE, JSON.stringify(this.evenings()));
    } catch {
      /* stockage indisponible */
    }
  }

  // ---------- groupe de joueurs (étape 1 : liste, invitation, disponibles)
  group = signal<Group>(this.loadGroup());
  editId = signal<string | null>(null);
  groupMsg = signal('');
  availableCount = computed(() => this.group().members.filter((m) => m.available).length);
  plan = computed(() => planLabel(this.availableCount()));
  invite = computed(() => inviteText(this.group()));
  // Numéros exploitables pour le SMS groupé.
  phones = computed(() => this.group().members.map((m) => m.phone.trim()).filter((p) => intlPhone(p)));
  // Joueurs du groupe pour « Nouvelle partie » : disponibles d'abord.
  pickList = computed(() => [...this.group().members].sort((a, b) => Number(b.available) - Number(a.available) || a.name.localeCompare(b.name)));
  readonly contactsApi = (navigator as unknown as { contacts?: ContactsApi }).contacts ?? null;
  readonly canShare = typeof navigator.share === 'function';
  readonly intl = intlPhone;

  wa(num: string | null): string {
    return waLink(this.invite(), num);
  }
  sms(): string {
    return smsLink(this.phones(), this.invite());
  }

  openGroup(): void {
    this.editId.set(null);
    this.groupMsg.set('');
    this.view.set('group');
  }
  setGroup(p: Partial<Group>): void {
    this.group.update((g) => ({ ...g, ...p }));
    this.saveGroup();
  }
  private setMembers(fn: (m: Member[]) => Member[]): void {
    this.setGroup({ members: fn(this.group().members) });
  }
  private hasName(name: string, exceptId?: string): boolean {
    const k = name.trim().toLocaleLowerCase('fr');
    return this.group().members.some((m) => m.id !== exceptId && m.name.toLocaleLowerCase('fr') === k);
  }
  addMember(name: string, phone: string): void {
    const n = name.trim();
    if (!n) return;
    if (this.hasName(n)) {
      this.groupMsg.set(`${n} est déjà dans le groupe.`);
      return;
    }
    this.setMembers((list) => [...list, { id: newMemberId(), name: n, phone: phone.trim(), available: false }]);
    this.groupMsg.set(phone.trim() && !intlPhone(phone) ? `${n} ajouté(e) : numéro à vérifier (${phone.trim()}).` : '');
  }
  saveMember(id: string, name: string, phone: string): void {
    const n = name.trim();
    if (!n) return;
    if (this.hasName(n, id)) {
      this.groupMsg.set(`${n} est déjà dans le groupe.`);
      return;
    }
    this.setMembers((list) => list.map((m) => (m.id === id ? { ...m, name: n, phone: phone.trim() } : m)));
    this.editId.set(null);
    this.groupMsg.set('');
  }
  removeMember(m: Member): void {
    if (!confirm(`Retirer ${m.name} du groupe ?`)) return;
    this.setMembers((list) => list.filter((x) => x.id !== m.id));
    this.editId.set(null);
  }
  toggleAvailable(id: string): void {
    this.setMembers((list) => list.map((m) => (m.id === id ? { ...m, available: !m.available } : m)));
  }
  clearAvailable(): void {
    this.setMembers((list) => list.map((m) => ({ ...m, available: false })));
  }
  // Contacts du téléphone (Android) : nom et premier numéro de chacun.
  async fromContacts(): Promise<void> {
    if (!this.contactsApi) return;
    try {
      const picked = await this.contactsApi.select(['name', 'tel'], { multiple: true });
      let added = 0;
      const skipped: string[] = [];
      for (const c of picked) {
        const name = (c.name?.[0] ?? '').trim();
        if (!name) continue;
        if (this.hasName(name)) { skipped.push(name); continue; }
        this.setMembers((list) => [...list, { id: newMemberId(), name, phone: (c.tel?.[0] ?? '').trim(), available: false }]);
        added++;
      }
      this.groupMsg.set(`${added} joueur${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''}` + (skipped.length ? ` ; déjà dans le groupe : ${skipped.join(', ')}.` : '.'));
    } catch {
      /* sélection annulée */
    }
  }
  // Fiches de contacts (.vcf) : lues, proposées à cocher, puis ajoutées.
  vcfPick = signal<{ name: string; phone: string; on: boolean; dup: boolean; why?: string }[] | null>(null);
  vcfCount = computed(() => (this.vcfPick() ?? []).filter((c) => c.on && !c.dup).length);
  importVcf(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    if (files.length === 0) return;
    Promise.all(files.map((f) => f.text())).then((texts) => {
      const seen = new Set<string>();
      const list = texts.flatMap((t) => parseVcf(t)).map((c) => {
        const k = c.name.toLocaleLowerCase('fr');
        const inGroup = this.hasName(c.name);
        const twice = !inGroup && seen.has(k);
        seen.add(k);
        const dup = inGroup || twice;
        return { ...c, on: !dup, dup, why: inGroup ? 'déjà dans le groupe' : twice ? 'en double dans le fichier' : undefined };
      });
      if (list.length === 0) {
        this.vcfPick.set(null);
        this.groupMsg.set('Aucun contact trouvé dans ce fichier (fiche de contact .vcf attendue).');
        return;
      }
      this.groupMsg.set('');
      this.vcfPick.set(list);
    });
  }
  vcfToggle(i: number): void {
    this.vcfPick.update((l) => (l ?? []).map((c, k) => (k === i ? { ...c, on: !c.on } : c)));
  }
  vcfAll(on: boolean): void {
    this.vcfPick.update((l) => (l ?? []).map((c) => ({ ...c, on: c.dup ? false : on })));
  }
  vcfAdd(): void {
    const chosen = (this.vcfPick() ?? []).filter((c) => c.on && !c.dup && !this.hasName(c.name));
    this.setMembers((list) => [...list, ...chosen.map((c) => ({ id: newMemberId(), name: c.name, phone: c.phone, available: false }))]);
    this.vcfPick.set(null);
    this.groupMsg.set(`${chosen.length} joueur${chosen.length > 1 ? 's' : ''} ajouté${chosen.length > 1 ? 's' : ''} au groupe.`);
  }

  async shareInvite(): Promise<void> {
    try {
      await navigator.share({ title: 'Soirée tarot', text: this.invite() });
    } catch {
      /* partage annulé */
    }
  }
  // 3 ou 4 disponibles : partie prête, joueurs placés dans l'ordre du groupe.
  gameWithAvailable(): void {
    const av = this.group().members.filter((m) => m.available).map((m) => m.name);
    this.setupTitle.set(nowTitle());
    const relais = av.length === 3;
    this.setupRelais.set(relais);
    const seats = relais ? (['S', 'E', 'O'] as Seat[]) : SEATS;
    const names: Record<Seat, string> = { N: '', S: '', E: '', O: '' };
    seats.forEach((s, k) => (names[s] = av[k] ?? ''));
    this.setupNames.set(names);
    this.view.set('setup');
  }
  // « Nouvelle partie » : place ou retire un joueur du groupe.
  seated(name: string): boolean {
    return SEATS.some((s) => !(s === 'N' && this.setupRelais()) && this.setupNames()[s].trim() === name);
  }
  pick(name: string): void {
    const names = { ...this.setupNames() };
    const free = SEATS.filter((s) => !(s === 'N' && this.setupRelais()));
    const at = free.find((s) => names[s].trim() === name);
    if (at) names[at] = '';
    else {
      const empty = free.find((s) => !names[s].trim());
      if (!empty) return;
      names[empty] = name;
    }
    this.setupNames.set(names);
  }
  exportGroup(): void {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([groupFile(this.group())], { type: 'application/json' }));
    const base = (this.group().name || 'groupe-tarot').replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'groupe-tarot';
    a.download = `${base}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  importGroup(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    file.text().then((t) => {
      const g = parseGroupFile(t);
      if (!g) {
        this.groupMsg.set('Ce fichier n\'est pas une sauvegarde de groupe.');
        return;
      }
      const cur = this.group();
      if (cur.members.length > 0 && !confirm(`Remplacer le groupe actuel (${cur.members.length} joueurs) par celui du fichier (${g.members.length} joueurs) ?`)) return;
      this.group.set(g);
      this.saveGroup();
      this.groupMsg.set(`Groupe chargé : ${g.members.length} joueur${g.members.length > 1 ? 's' : ''}.`);
    });
  }
  private loadGroup(): Group {
    try {
      const v = localStorage.getItem(GROUP_STORE);
      return (v && parseGroupFile(v)) || emptyGroup();
    } catch {
      return emptyGroup();
    }
  }
  private saveGroup(): void {
    try {
      localStorage.setItem(GROUP_STORE, JSON.stringify(this.group()));
    } catch {
      /* stockage indisponible : le groupe reste à l'écran */
    }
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
