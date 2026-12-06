import { DealInput, computeDeal } from './tarot-score';

const base: DealInput = {
  contract: 'prise',
  oudlers: 2,
  points: 41,
  petitAuBout: 'none',
  handfulAttack: 'none',
  handfulDefense: 'none',
  slam: 'none',
};
const deal = (p: Partial<DealInput>) => computeDeal({ ...base, ...p });

describe('computeDeal (barème FFT)', () => {
  it('points à réaliser selon les bouts : 56, 51, 41, 36', () => {
    expect([0, 1, 2, 3].map((b) => deal({ oudlers: b as 0 | 1 | 2 | 3 }).target)).toEqual([56, 51, 41, 36]);
  });

  it('prise faite pile : 25', () => {
    expect(deal({}).result).toBe(25);
    expect(deal({}).made).toBe(true);
  });

  it('exemple validé : garde, 2 bouts, 49 points, petit au bout attaque → 86', () => {
    expect(deal({ contract: 'garde', points: 49, petitAuBout: 'attack' }).result).toBe(86);
  });

  it('garde chutée de 5 (2 bouts, 36 points) : −60', () => {
    const r = deal({ contract: 'garde', points: 36 });
    expect(r.made).toBe(false);
    expect(r.result).toBe(-60);
  });

  it('multiplicateurs : ×1, ×2, ×4, ×6', () => {
    expect(deal({ contract: 'prise', points: 51 }).result).toBe(35);
    expect(deal({ contract: 'garde', points: 51 }).result).toBe(70);
    expect(deal({ contract: 'garde_sans', points: 51 }).result).toBe(140);
    expect(deal({ contract: 'garde_contre', points: 51 }).result).toBe(210);
  });

  it('petit au bout de la défense sur un contrat fait : (25 + 0 − 10) × 2 = 30', () => {
    expect(deal({ contract: 'garde', petitAuBout: 'defense' }).result).toBe(30);
  });

  it('petit au bout de la défense sur un contrat chuté : aggrave la chute', () => {
    // 2 bouts, 40 points : chute de 1 → −(25+1) − 10 = −36, × 1
    expect(deal({ points: 40, petitAuBout: 'defense' }).result).toBe(-36);
  });

  it('poignées non multipliées, au camp gagnant', () => {
    expect(deal({ contract: 'garde', handfulAttack: 'simple' }).result).toBe(50 + 20);
    expect(deal({ contract: 'garde', points: 40, handfulAttack: 'double' }).result).toBe(-52 - 30);
  });

  it('poignée en attaque et en défense : cumul pour le vainqueur de la donne', () => {
    expect(deal({ handfulAttack: 'simple', handfulDefense: 'double' }).result).toBe(25 + 50);
    expect(deal({ points: 40, handfulAttack: 'simple', handfulDefense: 'triple' }).result).toBe(-26 - 60);
  });

  it('chelems : annoncé +400, non annoncé +200, annoncé chuté −200', () => {
    expect(deal({ contract: 'garde_sans', oudlers: 3, points: 91, slam: 'announced_made' }).result).toBe((25 + 55) * 4 + 400);
    expect(deal({ contract: 'garde', oudlers: 3, points: 91, slam: 'unannounced_made' }).result).toBe((25 + 55) * 2 + 200);
    expect(deal({ contract: 'garde', points: 45, slam: 'announced_failed' }).result).toBe((25 + 4) * 2 - 200);
  });

  it('chelem de la défense : +200 pour chaque défenseur (−600 au preneur)', () => {
    const r = deal({ contract: 'garde', oudlers: 0, points: 0, slam: 'defense' });
    // chute de 56 : −(25+56) × 2 = −162, puis −200
    expect(r.result).toBe(-362);
    expect(-r.result - (-162 * -1)).toBe(200);
  });

  it('décomposition lisible', () => {
    expect(deal({ contract: 'garde', points: 49, petitAuBout: 'attack' }).detail).toBe('((25 + 8) + 10) × 2 = 86');
  });
});
