import { shortTournamentLabel } from './challenge-labels';

describe('shortTournamentLabel — titres courts des colonnes du Challenge', () => {
  it('dates chiffrées', () => {
    expect(shortTournamentLabel('Tournoi du 02/09/2026')).toBe('02/09');
    expect(shortTournamentLabel('Tournoi du 2/9')).toBe('02/09');
    expect(shortTournamentLabel('Soirée 25.11.26')).toBe('25/11');
    expect(shortTournamentLabel('25-11-2026')).toBe('25/11');
  });
  it('dates en toutes lettres', () => {
    expect(shortTournamentLabel('Tournoi du 25 novembre')).toBe('25/11');
    expect(shortTournamentLabel('Tournoi du 1er décembre')).toBe('01/12');
    expect(shortTournamentLabel('3 sept 2026')).toBe('03/09');
    expect(shortTournamentLabel('Tournoi du 14 Février')).toBe('14/02');
  });
  it('formats rencontrés au club', () => {
    expect(shortTournamentLabel('Classement 16092026')).toBe('16/09');
    expect(shortTournamentLabel('16092026')).toBe('16/09');
    expect(shortTournamentLabel('Soirée du 23-sept')).toBe('23/09');
    expect(shortTournamentLabel('Mercredi 7 oct. 2026')).toBe('07/10');
    expect(shortTournamentLabel('28/10/26')).toBe('28/10');
    expect(shortTournamentLabel('02.12.2026')).toBe('02/12');
    expect(shortTournamentLabel('Soirée 1 du 7 oct')).toBe('07/10');
  });
  it('noms sans date conservés', () => {
    expect(shortTournamentLabel('Tournoi 3')).toBe('Tournoi 3');
    expect(shortTournamentLabel('Open de Noël')).toBe('Open de Noël');
    expect(shortTournamentLabel('Soirée 12 joueurs')).toBe('Soirée 12 joueurs');
    expect(shortTournamentLabel('Tournoi n°5')).toBe('Tournoi n°5');
    expect(shortTournamentLabel('T11')).toBe('T11');
    expect(shortTournamentLabel('Tournoi 3 - 12 joueurs')).toBe('Tournoi 3 - 12 joueurs');
  });
  it('pas de fausse date', () => {
    expect(shortTournamentLabel('Tournoi 45/13')).toBe('Tournoi 45/13');
  });
});
