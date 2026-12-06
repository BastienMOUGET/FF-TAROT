import { DonneRow, donneDetail, donneFromHand, donneResult, donneScore, donneSummary, emptyDonne } from './donne';

const row = (p: Partial<DonneRow>): DonneRow => ({ ...emptyDonne(), ...p });

describe('donne (saisie A à E)', () => {
  it('points du preneur : garde, 2 bouts, 49 points, petit au bout → +86', () => {
    const r = row({ taker: 'S', contract: 'garde', oudlers: 2, points: '49', petitAuBout: 'attack' });
    expect(donneResult(r)).toBe(86);
    expect(donneScore(r, 'S')).toBe(258);
    expect(donneScore(r, 'N')).toBe(-86);
  });

  it('« chuté de 20 » = 31 points avec 1 bout : −45', () => {
    const a = row({ taker: 'E', contract: 'prise', oudlers: 1, mode: 'gap', gapMade: false, gap: '20' });
    const b = row({ taker: 'E', contract: 'prise', oudlers: 1, points: '31' });
    expect(donneResult(a)).toBe(-45);
    expect(donneResult(b)).toBe(-45);
  });

  it('« fait de 0 » possible, « chuté de 0 » impossible', () => {
    expect(donneResult(row({ taker: 'N', contract: 'prise', oudlers: 0, mode: 'gap', gap: '0' }))).toBe(25);
    expect(donneResult(row({ taker: 'N', contract: 'prise', oudlers: 0, mode: 'gap', gapMade: false, gap: '0' }))).toBeNull();
  });

  it('saisie incomplète : pas de résultat', () => {
    expect(donneResult(row({ taker: 'N', contract: 'garde' }))).toBeNull();
    expect(donneResult(row({ contract: 'garde', oudlers: 1, points: '60' }))).toBeNull();
  });

  it('mode résultat seul (feuille de marque)', () => {
    const r = row({ mode: 'result', taker: 'O', resultMade: false, resultValue: '30' });
    expect(donneResult(r)).toBe(-30);
    expect(donneScore(r, 'O')).toBe(-90);
    expect(donneSummary(r)).toBe('chuté · -30');
  });

  it('résumé d’une donne repliée', () => {
    expect(donneSummary(row({ taker: 'S', contract: 'garde', oudlers: 2, points: '49', petitAuBout: 'attack' }))).toBe('Garde · fait de 8 · +86');
  });

  it('détail conservé et relu à l’identique depuis le PC', () => {
    const r = row({ taker: 'S', contract: 'garde_sans', oudlers: 3, points: '60', handfulAttack: 'double' });
    const h = { taker_seat: 'S' as const, score_n: donneScore(r, 'N'), score_s: donneScore(r, 'S'), score_e: donneScore(r, 'E'), score_o: donneScore(r, 'O'), detail: donneDetail(r) };
    expect(donneFromHand(h)).toEqual(r);
  });

  it('donne corrigée au PC (scores différents) : relue comme résultat', () => {
    const r = row({ taker: 'S', contract: 'garde', oudlers: 2, points: '49' });
    const h = { taker_seat: 'S' as const, score_n: -50, score_s: 150, score_e: -50, score_o: -50, detail: donneDetail(r) };
    const back = donneFromHand(h)!;
    expect(back.mode).toBe('result');
    expect(donneResult(back)).toBe(50);
  });

  it('donne saisie au PC sans preneur : non reconstituable', () => {
    expect(donneFromHand({ taker_seat: null, score_n: 10, score_s: -10, score_e: 0, score_o: 0 })).toBeNull();
  });
});
