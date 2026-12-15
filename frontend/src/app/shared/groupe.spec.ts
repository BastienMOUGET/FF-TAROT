import { emptyGroup, groupFile, intlPhone, inviteText, parseGroupFile, parseVcf, planLabel, smsLink, tablePlan, waLink } from './groupe';

describe('groupe de joueurs du marqueur', () => {
  it('numéros au format international', () => {
    expect(intlPhone('06 12 34 56 78')).toBe('33612345678');
    expect(intlPhone('06.12.34.56.78')).toBe('33612345678');
    expect(intlPhone('+33 6 12 34 56 78')).toBe('33612345678');
    expect(intlPhone('0041 79 123 45 67')).toBe('41791234567');
    expect(intlPhone('03 84 00 00 00')).toBe('33384000000');
    expect(intlPhone('123')).toBeNull();
    expect(intlPhone('')).toBeNull();
  });

  it('répartition en tables de 4 et de 3 avec Relais', () => {
    expect(tablePlan(4)).toEqual({ four: 1, three: 0, left: 0 });
    expect(tablePlan(3)).toEqual({ four: 0, three: 1, left: 0 });
    expect(tablePlan(7)).toEqual({ four: 1, three: 1, left: 0 });
    expect(tablePlan(6)).toEqual({ four: 0, three: 2, left: 0 });
    expect(tablePlan(9)).toEqual({ four: 0, three: 3, left: 0 });
    expect(tablePlan(13)).toEqual({ four: 1, three: 3, left: 0 });
    expect(tablePlan(16)).toEqual({ four: 4, three: 0, left: 0 });
    expect(tablePlan(5)).toEqual({ four: 1, three: 0, left: 1 });
    expect(tablePlan(2)).toEqual({ four: 0, three: 0, left: 2 });
    // Toujours tous les joueurs comptés
    for (let n = 3; n <= 40; n++) {
      const p = tablePlan(n);
      expect(4 * p.four + 3 * p.three + p.left).toBe(n);
    }
  });

  it('libellé de la répartition', () => {
    expect(planLabel(8)).toBe('8 disponibles : 2 tables de 4.');
    expect(planLabel(7)).toBe('7 disponibles : 1 table de 4 et 1 table de 3 avec Relais.');
    expect(planLabel(5)).toBe('5 disponibles : 1 table de 4, 1 joueur en attente.');
    expect(planLabel(2)).toBe('2 disponibles : il faut au moins 3 joueurs.');
  });

  it('message d\'invitation', () => {
    const g = { ...emptyGroup(), date: '2026-12-11', time: '20:30', place: 'chez Paul', note: 'Apportez les cartes !' };
    expect(inviteText(g)).toBe('Soirée tarot — vendredi 11 décembre à 20h30 — chez Paul\n\nApportez les cartes !\n\nQui est disponible ? Répondez dans ce fil.');
    expect(inviteText(emptyGroup())).toBe('Soirée tarot\n\nQui est disponible ? Répondez dans ce fil.');
  });

  it('liens WhatsApp et SMS', () => {
    expect(waLink('a b', '33612345678')).toBe('https://wa.me/33612345678?text=a%20b');
    expect(waLink('é')).toBe('https://wa.me/?text=%C3%A9');
    expect(smsLink(['0612345678', '0698765432'], 'x y')).toBe('sms:0612345678,0698765432?&body=x%20y');
  });

  it('fiches de contacts .vcf (iPhone, Android, anciens exports)', () => {
    const iphone = [
      'BEGIN:VCARD', 'VERSION:3.0', 'N:Martin;Élodie;;;', 'FN:Élodie Martin',
      'item1.TEL;type=HOME;type=VOICE;type=pref:03 84 00 00 00', 'item2.TEL;type=CELL;type=VOICE:06 12 34 56 78', 'END:VCARD',
      'BEGIN:VCARD', 'VERSION:3.0', 'N:Dupont;Jean;;;', 'FN:Jean Dupont', 'TEL;type=CELL:+33 6 98 76 54 32', 'END:VCARD',
    ].join('\r\n');
    expect(parseVcf(iphone)).toEqual([
      { name: 'Élodie Martin', phone: '06 12 34 56 78' },
      { name: 'Jean Dupont', phone: '+33 6 98 76 54 32' },
    ]);
    // Ancien Android : quoted-printable, nom seulement dans N, ligne repliée
    const android = [
      'BEGIN:VCARD', 'VERSION:2.1', 'N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:L=C3=A9ger;Andr=C3=A9;;;',
      'TEL;CELL:0611', ' 223344', 'END:VCARD',
      'BEGIN:VCARD', 'VERSION:4.0', 'FN:Sans numéro', 'END:VCARD',
      'BEGIN:VCARD', 'VERSION:4.0', 'TEL:0600000000', 'END:VCARD',
    ].join('\n');
    expect(parseVcf(android)).toEqual([
      { name: 'André Léger', phone: '0611223344' },
      { name: 'Sans numéro', phone: '' },
    ]);
    expect(parseVcf('pas un vcf')).toEqual([]);
    expect(parseVcf('BEGIN:VCARD\nFN:A\\, B\nTEL;VALUE=uri:tel:+33612345678\nEND:VCARD')).toEqual([{ name: 'A, B', phone: '+33612345678' }]);
  });

  it('fichier de sauvegarde : aller-retour, fichier invalide refusé', () => {
    const g = { ...emptyGroup(), name: 'Tarot du vendredi', members: [{ id: 'a', name: 'Paul', phone: '06', available: true }] };
    expect(parseGroupFile(groupFile(g))).toEqual(g);
    expect(parseGroupFile('pas du json')).toBeNull();
    expect(parseGroupFile('{"x":1}')).toBeNull();
    const cleaned = parseGroupFile('{"members":[{"name":" Léa "},{"name":""},{"phone":"06"}]}');
    expect(cleaned?.members.map((m) => m.name)).toEqual(['Léa']);
  });
});
