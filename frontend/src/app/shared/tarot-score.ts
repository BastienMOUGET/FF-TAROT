// Calcul d'une donne de tarot à 4, barème FFT (validé par le club le
// 2026-12-06). Le résultat est celui qu'on note sur la feuille de marque :
// chacun des trois défenseurs marque son opposé, le preneur 3 fois ce
// résultat. Positif si le contrat est fait, négatif s'il chute.

export type Contract = 'prise' | 'garde' | 'garde_sans' | 'garde_contre';
export type Side = 'none' | 'attack' | 'defense';
export type Handful = 'none' | 'simple' | 'double' | 'triple';
export type Slam =
  | 'none'
  | 'announced_made' // chelem annoncé et réalisé par le preneur : +400
  | 'unannounced_made' // chelem non annoncé, réalisé : +200
  | 'announced_failed' // chelem annoncé, non réalisé : −200
  | 'defense'; // chelem réalisé par la défense : +200 pour chaque défenseur

export interface DealInput {
  contract: Contract;
  oudlers: 0 | 1 | 2 | 3; // nombre de bouts du preneur
  points: number; // points réalisés par le preneur (0 à 91)
  petitAuBout: Side;
  handfulAttack: Handful;
  handfulDefense: Handful;
  slam: Slam;
}

export const CONTRACT_LABEL: Record<Contract, string> = {
  prise: 'Prise',
  garde: 'Garde',
  garde_sans: 'Garde sans',
  garde_contre: 'Garde contre',
};
export const MULTIPLIER: Record<Contract, number> = { prise: 1, garde: 2, garde_sans: 4, garde_contre: 6 };
// Points à réaliser selon le nombre de bouts.
export const TARGET = [56, 51, 41, 36] as const;
export const HANDFUL_POINTS: Record<Handful, number> = { none: 0, simple: 20, double: 30, triple: 40 };
export const SLAM_POINTS: Record<Slam, number> = {
  none: 0,
  announced_made: 400,
  unannounced_made: 200,
  announced_failed: -200,
  defense: -200,
};

export interface DealResult {
  made: boolean; // contrat fait
  target: number; // points à réaliser
  gap: number; // écart entre réalisé et demandé
  result: number; // résultat de la donne (pour un défenseur, au signe près)
  detail: string; // décomposition lisible
}

export function computeDeal(d: DealInput): DealResult {
  const target = TARGET[d.oudlers];
  const made = d.points >= target;
  const gap = Math.abs(d.points - target);
  const sign = made ? 1 : -1;
  const mult = MULTIPLIER[d.contract];
  // Petit au bout : 10 au camp qui l'a mené au dernier pli, multiplié par
  // le contrat comme la base.
  const pab = d.petitAuBout === 'attack' ? 10 : d.petitAuBout === 'defense' ? -10 : 0;
  const contractPart = (sign * (25 + gap) + pab) * mult;
  // Poignées : non multipliées ; celles de l'attaque et de la défense se
  // cumulent au profit du camp qui gagne la donne.
  const handfuls = HANDFUL_POINTS[d.handfulAttack] + HANDFUL_POINTS[d.handfulDefense];
  const handfulPart = sign * handfuls;
  const slamPart = SLAM_POINTS[d.slam];
  const result = contractPart + handfulPart + slamPart;

  const parts = [`(${made ? '' : '−'}(25 + ${gap})${pab ? (pab > 0 ? ' + 10' : ' − 10') : ''}) × ${mult}`];
  if (handfuls) parts.push(`${made ? '+' : '−'} ${handfuls} (poignée${d.handfulAttack !== 'none' && d.handfulDefense !== 'none' ? 's' : ''})`);
  if (slamPart) parts.push(`${slamPart > 0 ? '+' : '−'} ${Math.abs(slamPart)} (chelem)`);
  return { made, target, gap, result: result === 0 ? 0 : result, detail: `${parts.join(' ')} = ${result}` };
}
