import { isScanChar, licenceKey, scanDigits } from './scan-card';

describe('lecture d\'une carte au lecteur de codes-barres', () => {
  it('lecteur en QWERTY sur Windows AZERTY : caractères remis en chiffres', () => {
    expect(scanDigits("&àééà'-")).toBe('1022046');
    expect(scanDigits('&é"\'(-è_çà')).toBe('1234567890');
    expect(licenceKey(scanDigits("&àééà'-"))).toBe('1022046');
  });

  it('numéro déjà en chiffres : inchangé', () => {
    expect(scanDigits(' 1022046 ')).toBe('1022046');
    // Un tiret dans un numéro saisi avec des chiffres n'est pas un 6.
    expect(scanDigits('12-34')).toBe('12-34');
  });

  it('caractères possibles d\'un numéro lu', () => {
    for (const c of '0123456789&é"\'(-è_çà') expect(isScanChar(c)).toBe(true);
    for (const c of 'aZ ;,.') expect(isScanChar(c)).toBe(false);
  });
});
