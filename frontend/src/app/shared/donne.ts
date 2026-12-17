// Une donne telle qu'on la saisit au téléphone, dans l'ordre où elle se
// joue (retour du club du 2026-12-06) : A preneur, B contrat et bouts,
// C points — réalisés par le preneur, ou « fait de / chuté de » —,
// D annonces, E résultat. Commun au marqueur autonome et à la saisie des
// tables en tournoi (PABB90), pour un seul calcul : tarot-score.ts.
//
// Mode « result » : saisie du seul résultat noté sur la feuille de marque
// (saisie détaillée désactivée dans l'Administration, ou donne saisie au
// PC sans détail).

import { CONTRACT_LABEL, Contract, DealInput, DealResult, Handful, Side, Slam, TARGET, computeDeal } from './tarot-score';

export type Seat = 'N' | 'S' | 'E' | 'O';
export const SEATS: Seat[] = ['N', 'S', 'E', 'O'];

export interface DonneRow {
  taker: Seat | '';
  mode: 'points' | 'gap' | 'result';
  contract: Contract | '';
  oudlers: number | null; // 0 à 3
  points: string; // points réalisés par le preneur
  gapMade: boolean; // « fait de » / « chuté de »
  gap: string;
  resultMade: boolean; // mode « result » : fait / chuté
  resultValue: string; // mode « result » : résultat de la donne
  petitAuBout: Side;
  handfulAttack: Handful;
  handfulDefense: Handful;
  slam: Slam;
}

export function emptyDonne(mode: DonneRow['mode'] = 'points'): DonneRow {
  return {
    taker: '', mode, contract: '', oudlers: null, points: '', gapMade: true, gap: '',
    resultMade: true, resultValue: '', petitAuBout: 'none', handfulAttack: 'none', handfulDefense: 'none', slam: 'none',
  };
}

const isInt = (v: string) => /^\d+$/.test(v.trim());

// Points réalisés par le preneur (modes détaillés), ou null.
export function takerPoints(r: DonneRow): number | null {
  if (r.oudlers === null || r.mode === 'result') return null;
  if (r.mode === 'points') {
    if (!isInt(r.points)) return null;
    const p = Number(r.points);
    return p <= 91 ? p : null;
  }
  if (!isInt(r.gap)) return null;
  const g = Number(r.gap);
  if (!r.gapMade && g === 0) return null; // « chuté de 0 » n'existe pas
  const p = r.gapMade ? TARGET[r.oudlers] + g : TARGET[r.oudlers] - g;
  return p >= 0 && p <= 91 ? p : null;
}

// « Fait de / chuté de » sans les bouts : le résultat ne dépend que de
// l'écart (25 + écart, × contrat, + annonces), pas des bouts. On calcule
// avec des bouts de convention (3 si fait, 0 si chuté) qui donnent le même
// écart ; les points réalisés restent, eux, inconnus (takerPoints → null).
// Retour du 2026-12-16 : la donne ne se calculait pas sans les bouts.
function gapWithoutOudlers(r: DonneRow): { oudlers: number; points: number } | null {
  if (r.mode !== 'gap' || r.oudlers !== null || !isInt(r.gap)) return null;
  const g = Number(r.gap);
  if (!r.gapMade && g === 0) return null;
  const o = r.gapMade ? 3 : 0;
  const p = r.gapMade ? TARGET[o] + g : TARGET[o] - g;
  return p >= 0 && p <= 91 ? { oudlers: o, points: p } : null;
}

// Calcul détaillé (modes points / gap), ou null.
export function donneDeal(r: DonneRow): DealResult | null {
  if (!r.taker || r.mode === 'result' || !r.contract) return null;
  let oudlers = r.oudlers;
  let pts = takerPoints(r);
  if (oudlers === null) {
    const w = gapWithoutOudlers(r);
    if (!w) return null;
    oudlers = w.oudlers;
    pts = w.points;
  }
  if (pts === null) return null;
  return computeDeal({
    contract: r.contract,
    oudlers: oudlers as DealInput['oudlers'],
    points: pts,
    petitAuBout: r.petitAuBout,
    handfulAttack: r.handfulAttack,
    handfulDefense: r.handfulDefense,
    slam: r.slam,
  });
}

// Résultat de la donne (chaque défenseur marque son opposé, le preneur 3
// fois ce résultat), ou null si la saisie est incomplète.
export function donneResult(r: DonneRow): number | null {
  if (!r.taker) return null;
  if (r.mode === 'result') return isInt(r.resultValue) ? (r.resultMade ? 1 : -1) * Number(r.resultValue) : null;
  return donneDeal(r)?.result ?? null;
}

export function donneComplete(r: DonneRow): boolean {
  return donneResult(r) !== null;
}

export function donneScore(r: DonneRow, s: Seat): number {
  const res = donneResult(r);
  if (res === null) return 0;
  const v = s === r.taker ? 3 * res : -res;
  return v === 0 ? 0 : v;
}

export function signed(v: number): string {
  return v > 0 ? `+${v}` : String(v);
}

// Ce qui manque encore pour calculer la donne.
export function donneMissing(r: DonneRow): string {
  if (!r.taker) return 'choisissez le preneur';
  if (r.mode === 'result') return 'indiquez le résultat de la donne';
  if (!r.contract) return 'choisissez le contrat';
  if (r.mode === 'points') {
    if (r.oudlers === null) return 'indiquez les bouts du preneur';
    return isInt(r.points) ? 'points réalisés entre 0 et 91' : 'indiquez les points réalisés';
  }
  if (!isInt(r.gap)) return 'indiquez l’écart (« fait de » ou « chuté de »)';
  return !r.gapMade && Number(r.gap) === 0 ? 'un contrat ne chute pas de 0' : 'écart impossible pour ces bouts';
}

export function annoncesSummary(r: DonneRow): string {
  const a: string[] = [];
  if (r.petitAuBout !== 'none') a.push(`petit au bout ${r.petitAuBout === 'attack' ? 'attaque' : 'défense'}`);
  if (r.handfulAttack !== 'none') a.push('poignée attaque');
  if (r.handfulDefense !== 'none') a.push('poignée défense');
  if (r.slam !== 'none') a.push('chelem');
  return a.length ? a.join(' · ') : 'aucune';
}

// Résumé d'une donne repliée : « Garde · fait de 8 · +86 ».
export function donneSummary(r: DonneRow): string {
  const res = donneResult(r);
  if (res === null) return 'à compléter';
  if (r.mode === 'result') return `${res >= 0 ? 'fait' : 'chuté'} · ${signed(res)}`;
  const d = donneDeal(r)!;
  return `${CONTRACT_LABEL[r.contract as Contract]} · ${d.made ? 'fait' : 'chuté'} de ${d.gap} · ${signed(res)}`;
}

// Détail conservé avec la donne (colonne hand_results.detail, migration
// 016) pour la rouvrir telle qu'elle a été saisie.
export function donneDetail(r: DonneRow): string | null {
  if (r.mode === 'result') return null;
  const { taker, mode, contract, oudlers, points, gapMade, gap, petitAuBout, handfulAttack, handfulDefense, slam } = r;
  return JSON.stringify({ v: 1, taker, mode, contract, oudlers, points, gapMade, gap, petitAuBout, handfulAttack, handfulDefense, slam });
}

// Donne reconstituée depuis le PC : le détail s'il existe et redonne bien
// les mêmes scores (sinon la donne a été corrigée au PC), à défaut le
// résultat (preneur 3x, défenseurs l'opposé), à défaut null (donne saisie
// au PC sous une autre forme).
export function donneFromHand(h: { taker_seat: Seat | null; score_n: number; score_s: number; score_e: number; score_o: number; detail?: string | null }): DonneRow | null {
  const sc: Record<Seat, number> = { N: h.score_n, S: h.score_s, E: h.score_e, O: h.score_o };
  if (h.detail) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { v, ...d } = JSON.parse(h.detail);
      const r: DonneRow = { ...emptyDonne(d.mode), ...d };
      if (donneComplete(r) && SEATS.every((s) => donneScore(r, s) === sc[s])) return r;
    } catch {
      /* détail illisible : on retombe sur le résultat */
    }
  }
  if (h.taker_seat) {
    const d = sc[h.taker_seat] / 3;
    if (Number.isInteger(d) && SEATS.filter((s) => s !== h.taker_seat).every((s) => sc[s] === -d)) {
      return { ...emptyDonne('result'), taker: h.taker_seat, resultMade: d >= 0, resultValue: String(Math.abs(d)) };
    }
  }
  return null;
}
