// Groupe de joueurs du marqueur de tarot autonome (étape 1) : la liste des
// joueurs intéressés, avec leur portable, pour organiser une soirée au
// débotté. Tout reste dans le téléphone de l'organisateur ; les invitations
// partent par WhatsApp ou SMS (liens wa.me / sms:), aucun serveur.

export interface Member {
  id: string;
  name: string;
  phone: string; // tel que saisi (06 12 34 56 78, +33 6…)
  available: boolean; // disponible pour la prochaine soirée
}

export interface Group {
  name: string;
  members: Member[];
  // Invitation en préparation
  date: string; // AAAA-MM-JJ
  time: string; // HH:MM
  place: string;
  note: string;
}

export const GROUP_STORE = 'marqueur-groupe-v1';

export function emptyGroup(): Group {
  return { name: '', members: [], date: '', time: '', place: '', note: '' };
}

export function newMemberId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Numéro au format international, chiffres seuls (pour wa.me) : « 06 12 34
// 56 78 » → « 33612345678 ». Un numéro français à 10 chiffres prend
// l'indicatif 33. null si le numéro n'est pas exploitable.
export function intlPhone(raw: string): string | null {
  let s = (raw ?? '').replace(/[\s.\-()/]/g, '');
  if (s.startsWith('+')) s = s.slice(1);
  else if (s.startsWith('00')) s = s.slice(2);
  else if (/^0\d{9}$/.test(s)) s = '33' + s.slice(1);
  return /^\d{8,15}$/.test(s) ? s : null;
}

// Répartition de n joueurs en tables de 4, et de 3 avec un Relais (comme
// au club). Le plus de tables de 4 possible. 1, 2 ou 5 joueurs : pas de
// répartition exacte, des joueurs restent en attente.
export function tablePlan(n: number): { four: number; three: number; left: number } {
  if (n < 3) return { four: 0, three: 0, left: Math.max(0, n) };
  const three = (4 - (n % 4)) % 4;
  const four = (n - 3 * three) / 4;
  if (four >= 0) return { four, three, left: 0 };
  return { four: Math.floor(n / 4), three: 0, left: n % 4 };
}

export function planLabel(n: number): string {
  if (n === 0) return 'Personne n\'est encore coché disponible.';
  if (n < 3) return `${n} disponible${n > 1 ? 's' : ''} : il faut au moins 3 joueurs.`;
  const { four, three, left } = tablePlan(n);
  const parts: string[] = [];
  if (four) parts.push(`${four} table${four > 1 ? 's' : ''} de 4`);
  if (three) parts.push(`${three} table${three > 1 ? 's' : ''} de 3 avec Relais`);
  let s = `${n} disponibles : ${parts.join(' et ')}`;
  if (left) s += `, ${left} joueur${left > 1 ? 's' : ''} en attente`;
  return s + '.';
}

// « vendredi 12 décembre » (date saisie AAAA-MM-JJ, heure locale).
export function dateLabel(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function inviteText(g: Group): string {
  let when = dateLabel(g.date);
  if (g.time) when += (when ? ' à ' : '') + g.time.replace(':', 'h');
  const head = ['Soirée tarot', when, g.place.trim()].filter((x) => x).join(' — ');
  const lines = [head];
  if (g.note.trim()) lines.push('', g.note.trim());
  lines.push('', 'Qui est disponible ? Répondez dans ce fil.');
  return lines.join('\n');
}

// Message WhatsApp : à un numéro, ou sans numéro (WhatsApp demande alors à
// qui l'envoyer : le groupe WhatsApp du tarot, par exemple).
export function waLink(text: string, phone?: string | null): string {
  return `https://wa.me/${phone ?? ''}?text=${encodeURIComponent(text)}`;
}

// SMS à plusieurs numéros. « ?&body= » est compris par Android et iPhone.
export function smsLink(phones: string[], text: string): string {
  return `sms:${phones.join(',')}?&body=${encodeURIComponent(text)}`;
}

// ---------- fiches de contacts (.vcf)
// iPhone : l'app Contacts partage un ou plusieurs contacts en fichier
// .vcf (« Partager » › « Enregistrer dans Fichiers ») ; Android sait aussi
// exporter ses contacts en .vcf. Le marqueur lit ces fichiers pour proposer
// les noms à cocher : c'est l'équivalent, sur iPhone, du sélecteur de
// contacts d'Android (que Safari ne permet pas aux pages web).

export interface VcfContact {
  name: string;
  phone: string;
}

// Décodage « quoted-printable » (anciens exports Android, accents en =C3=A9).
function decodeQp(s: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(s.slice(i + 1, i + 3))) {
      bytes.push(parseInt(s.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(...new TextEncoder().encode(s[i]));
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

function unescapeVcf(s: string): string {
  return s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
}

export function parseVcf(text: string): VcfContact[] {
  // Lignes repliées (suite commençant par une espace ou une tabulation),
  // et « =\r\n » de fin de ligne en quoted-printable.
  const raw = (text ?? '').replace(/\r\n/g, '\n').replace(/=\n/g, '').replace(/\n[ \t]/g, '');
  const out: VcfContact[] = [];
  for (const card of raw.split(/BEGIN:VCARD/i).slice(1)) {
    let fn = '';
    let n = '';
    const tels: { v: string; mobile: boolean }[] = [];
    for (const line of card.split('\n')) {
      const i = line.indexOf(':');
      if (i < 0) continue;
      // « item1.TEL;type=CELL » (iPhone) : on ignore le préfixe de groupe.
      const head = line.slice(0, i).replace(/^item\d+\./i, '');
      const params = head.split(';');
      const key = params[0].toUpperCase();
      let value = line.slice(i + 1);
      if (/ENCODING=QUOTED-PRINTABLE/i.test(head)) value = decodeQp(value);
      value = unescapeVcf(value);
      if (key === 'FN') fn = value;
      else if (key === 'N') {
        const [family = '', given = ''] = value.split(';').map((x) => x.trim());
        n = [given, family].filter((x) => x).join(' ');
      } else if (key === 'TEL' && value) {
        tels.push({ v: value.replace(/^tel:/i, ''), mobile: /CELL|MOBILE|IPHONE/i.test(head) });
      }
    }
    const name = (fn || n).replace(/\s+/g, ' ').trim();
    if (!name) continue;
    const tel = tels.find((t) => t.mobile) ?? tels[0];
    out.push({ name, phone: tel ? tel.v.trim() : '' });
  }
  return out;
}

// Fichier de sauvegarde du groupe (changer de téléphone, passer la main).
export function parseGroupFile(text: string): Group | null {
  try {
    const o = JSON.parse(text);
    const src = o && o.kind === 'marqueur-groupe' ? o.group : o;
    if (!src || !Array.isArray(src.members)) return null;
    const g = { ...emptyGroup(), ...src } as Group;
    g.members = src.members
      .filter((m: Partial<Member>) => m && typeof m.name === 'string' && m.name.trim())
      .map((m: Partial<Member>) => ({
        id: typeof m.id === 'string' && m.id ? m.id : newMemberId(),
        name: String(m.name).trim(),
        phone: typeof m.phone === 'string' ? m.phone : '',
        available: !!m.available,
      }));
    return g;
  } catch {
    return null;
  }
}

export function groupFile(g: Group): string {
  return JSON.stringify({ kind: 'marqueur-groupe', version: 1, saved: new Date().toISOString(), group: g }, null, 2);
}
