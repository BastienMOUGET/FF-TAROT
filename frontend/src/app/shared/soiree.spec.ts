import {
  decodePayload, drawTables, encodePayload, eveningRanking, parseHash, resultLink, rowsTotals, tableLink,
} from './soiree';

// Hasard reproductible pour les tests.
function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

describe('soirée à plusieurs tables', () => {
  const players = (n: number) => Array.from({ length: n }, (_, i) => 'J' + (i + 1));

  it('tirage : tous les joueurs placés une seule fois, tables de 4 puis de 3 avec Relais', () => {
    for (let n = 3; n <= 30; n++) {
      if (n === 5) continue;
      const { tables, waiting } = drawTables(players(n), seeded(n));
      expect(waiting).toEqual([]);
      const seated = tables.flatMap((t) => Object.values(t.names)).filter((x) => x !== 'Relais');
      expect([...seated].sort()).toEqual([...players(n)].sort());
      expect(tables.map((t) => t.no)).toEqual(tables.map((_, i) => i + 1));
      const firstThree = tables.findIndex((t) => t.relais);
      if (firstThree >= 0) expect(tables.slice(firstThree).every((t) => t.relais && t.names.N === 'Relais')).toBe(true);
    }
    const seven = drawTables(players(7), seeded(1)).tables;
    expect(seven.map((t) => t.relais)).toEqual([false, true]);
  });

  it('tirage : 5 disponibles → une table de 4, un joueur en attente', () => {
    const { tables, waiting } = drawTables(players(5), seeded(3));
    expect(tables.length).toBe(1);
    expect(waiting.length).toBe(1);
  });

  it('tirage au hasard : deux tirages diffèrent', () => {
    const a = drawTables(players(16), seeded(1)).tables.map((t) => Object.values(t.names).join());
    const b = drawTables(players(16), seeded(2)).tables.map((t) => Object.values(t.names).join());
    expect(a).not.toEqual(b);
  });

  it('données dans l\'adresse : aller-retour avec accents', () => {
    const o = { v: 1, e: 'x', ti: 'Soirée du vendredi — chez Hélène', t: 2, r: false, s: ['Zoé', 'Bruno', 'Chloé', 'Émile'] };
    expect(decodePayload(encodePayload(o))).toEqual(o);
    expect(encodePayload(o)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('lien de table et lien de résultat relus', () => {
    const inv = { v: 1 as const, e: 'ev1', ti: 'Soirée', t: 3, r: true, s: ['Relais', 'A', 'B', 'C'] };
    const l = tableLink('https://x/marqueur/', inv);
    expect(l.startsWith('https://x/marqueur/#table=')).toBe(true);
    expect(parseHash(l.slice(l.indexOf('#')))).toEqual({ kind: 'table', data: inv });
    const res = { v: 1 as const, e: 'ev1', t: 3, s: inv.s, d: [[150, -50, -50, -50], [-60, 20, 20, 20]], k: 'NS' };
    const r = resultLink('https://x/marqueur/', res);
    expect(parseHash(r.slice(r.indexOf('#')))).toEqual({ kind: 'result', data: res });
  });

  it('adresses invalides ignorées', () => {
    expect(parseHash('')).toBeNull();
    expect(parseHash('#autre=abc')).toBeNull();
    expect(parseHash('#table=nimportequoi')).toBeNull();
    expect(parseHash('#resultat=' + encodePayload({ v: 1, e: 'a', t: 1, s: ['a', 'b', 'c', 'd'], d: [[1, 2]], k: '' }))).toBeNull();
    expect(parseHash('#table=' + encodePayload({ v: 2, e: 'a', t: 1, s: ['a', 'b', 'c', 'd'], ti: '', r: false }))).toBeNull();
  });

  it('classement de la soirée : toutes les tables, sans le Relais, ex aequo', () => {
    expect(rowsTotals([[75, -25, -25, -25], [-30, 10, 10, 10]])).toEqual({ N: 45, S: -15, E: -15, O: -15 });
    const r = eveningRanking([
      { no: 1, relais: false, names: { N: 'A', S: 'B', E: 'C', O: 'D' }, rows: [[150, -50, -50, -50]] },
      { no: 2, relais: true, names: { N: 'Relais', S: 'E', E: 'F', O: 'G' }, rows: [[-90, 150, -30, -30]] },
      { no: 3, relais: false, names: { N: 'H', S: 'I', E: 'J', O: 'K' }, rows: null },
    ]);
    expect(r.map((e) => `${e.place}.${e.name}${e.total}`)).toEqual(['1.A150', '1.E150', '3.F-30', '3.G-30', '5.B-50', '5.C-50', '5.D-50']);
    expect(r.some((e) => e.name === 'Relais')).toBe(false);
  });
});
