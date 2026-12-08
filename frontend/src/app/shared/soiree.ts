// Soirée à plusieurs tables du marqueur autonome (étape 2), sans serveur ni
// PC. L'organisateur tire les tables au sort parmi les disponibles de son
// groupe ; chaque table reçoit sa partie toute prête par un lien (QR code ou
// WhatsApp) et renvoie son résultat à l'organisateur par un lien. Les
// données voyagent dans l'adresse (après « # ») : rien ne passe par un
// serveur, la page ne les transmet jamais.

import { SEATS, Seat } from './donne';
import { tablePlan } from './groupe';

export interface TableResult {
  rows: number[][]; // une ligne par donne : points de N, S, E, O
  takers: string; // preneur de chaque donne (N, S, E, O ou « - »)
  received: string; // ISO
}

export interface EveningTable {
  no: number;
  relais: boolean; // table de 3 : Relais fixe en Nord
  names: Record<Seat, string>;
  gameId?: string | null; // partie jouée sur le téléphone de l'organisateur
  result?: TableResult | null; // résultat reçu d'un autre téléphone
}

export interface Evening {
  id: string;
  created: string;
  title: string;
  tables: EveningTable[];
  waiting: string[]; // joueurs sans place (5 disponibles, par exemple)
}

export const EVENING_STORE = 'marqueur-soirees-v1';

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function shuffle<T>(list: T[], rnd: () => number = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Tirage au sort : tables de 4 d'abord, puis tables de 3 avec le Relais en
// Nord (comme au club). Les joueurs en trop (1, 2 ou 5 disponibles)
// attendent.
export function drawTables(players: string[], rnd: () => number = Math.random): { tables: EveningTable[]; waiting: string[] } {
  const p = shuffle(players, rnd);
  const { four, three, left } = tablePlan(p.length);
  const tables: EveningTable[] = [];
  let k = 0;
  for (let i = 0; i < four; i++) {
    tables.push({ no: tables.length + 1, relais: false, names: { N: p[k], S: p[k + 1], E: p[k + 2], O: p[k + 3] } });
    k += 4;
  }
  for (let i = 0; i < three; i++) {
    tables.push({ no: tables.length + 1, relais: true, names: { N: 'Relais', S: p[k], E: p[k + 1], O: p[k + 2] } });
    k += 3;
  }
  return { tables, waiting: left ? p.slice(k) : [] };
}

// ---------- liens (données dans l'adresse, après « # »)

// Invitation d'une table : de quoi créer la partie sur son téléphone.
export interface TableInvite {
  v: 1;
  e: string; // soirée
  ti: string; // titre de la soirée
  t: number; // table
  r: boolean; // Relais
  s: string[]; // noms N, S, E, O
}

// Résultat d'une table, renvoyé à l'organisateur.
export interface ResultMsg {
  v: 1;
  e: string;
  t: number;
  s: string[];
  d: number[][];
  k: string;
}

export function encodePayload(o: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(o));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodePayload(s: string): unknown {
  try {
    const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export function tableLink(base: string, inv: TableInvite): string {
  return `${base}#table=${encodePayload(inv)}`;
}

export function resultLink(base: string, res: ResultMsg): string {
  return `${base}#resultat=${encodePayload(res)}`;
}

const isNames = (s: unknown): s is string[] => Array.isArray(s) && s.length === 4 && s.every((x) => typeof x === 'string');

// Lecture de l'adresse à l'ouverture : invitation d'une table ou résultat.
export function parseHash(hash: string): { kind: 'table'; data: TableInvite } | { kind: 'result'; data: ResultMsg } | null {
  const m = /^#(table|resultat)=([A-Za-z0-9_-]+)$/.exec(hash ?? '');
  if (!m) return null;
  const o = decodePayload(m[2]) as Record<string, unknown> | null;
  if (!o || o['v'] !== 1 || typeof o['e'] !== 'string' || typeof o['t'] !== 'number' || !isNames(o['s'])) return null;
  if (m[1] === 'table') {
    if (typeof o['ti'] !== 'string' || typeof o['r'] !== 'boolean') return null;
    return { kind: 'table', data: o as unknown as TableInvite };
  }
  const d = o['d'];
  if (!Array.isArray(d) || !d.every((r) => Array.isArray(r) && r.length === 4 && r.every((x) => Number.isInteger(x)))) return null;
  if (typeof o['k'] !== 'string') return null;
  return { kind: 'result', data: o as unknown as ResultMsg };
}

export function namesArray(n: Record<Seat, string>): string[] {
  return SEATS.map((s) => n[s]);
}

// ---------- classement de la soirée

export function rowsTotals(rows: number[][]): Record<Seat, number> {
  const t: Record<Seat, number> = { N: 0, S: 0, E: 0, O: 0 };
  for (const r of rows) SEATS.forEach((s, i) => (t[s] += r[i]));
  return t;
}

export interface EveningScore {
  name: string;
  table: number;
  total: number;
  hands: number;
  place: number;
}

// Classement des joueurs des tables qui ont des donnes (Relais exclu), par
// total de points ; ex aequo à la même place.
export function eveningRanking(tables: { no: number; relais: boolean; names: Record<Seat, string>; rows: number[][] | null }[]): EveningScore[] {
  const list: Omit<EveningScore, 'place'>[] = [];
  for (const t of tables) {
    if (!t.rows || t.rows.length === 0) continue;
    const tot = rowsTotals(t.rows);
    for (const s of SEATS) {
      if (t.relais && s === 'N') continue;
      list.push({ name: t.names[s], table: t.no, total: tot[s], hands: t.rows.length });
    }
  }
  list.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  return list.map((e, i) => ({ ...e, place: i > 0 && list[i - 1].total === e.total ? list.findIndex((x) => x.total === e.total) + 1 : i + 1 }));
}
