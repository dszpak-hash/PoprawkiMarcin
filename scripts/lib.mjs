// Wspólne funkcje automatów: odczyt bazy, wybór zadań, treść maila, wysyłka.
import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';

import { readFileSync } from 'node:fs';

export const env = (k, d = '') => process.env[k] || d;
// Ustawienia z config.js (adres bazy, klucz publiczny, adres strony) — sekrety GitHuba mają pierwszeństwo.
const fileCfg = (() => {
  try {
    const t = readFileSync(new URL('../config.js', import.meta.url), 'utf8');
    const g = k => (t.match(new RegExp(k + "\\s*:\\s*'([^']*)'")) || [])[1] || '';
    return { url: g('supabaseUrl'), key: g('supabaseAnonKey'), appUrl: g('appUrl') };
  } catch { return {}; }
})();
export const APP_URL = () => env('APP_URL', fileCfg.appUrl || '').replace(/#.*$/, '');
let _sb = null;
export function db() {
  if (!_sb) {
    const url = env('SUPABASE_URL', fileCfg.url), key = env('SUPABASE_SERVICE_ROLE_KEY', fileCfg.key);
    if (!url || !key || /TWOJ/.test(url + key)) throw new Error('Brak adresu lub klucza bazy: uzupełnij config.js albo sekrety SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.');
    _sb = createClient(url, key, { auth: { persistSession: false } });
  }
  return _sb;
}

// --- daty (czas polski)
export const todayStr = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(new Date());
export const daysTo = due => due ? Math.round((Date.parse(due + 'T00:00:00Z') - Date.parse(todayStr() + 'T00:00:00Z')) / 864e5) : null;
const WD = ['nd', 'pn', 'wt', 'śr', 'czw', 'pt', 'sob'];
export const fmtD = due => { const d = new Date(due + 'T12:00:00Z'); return `${WD[d.getUTCDay()]} ${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };

// --- dane
export async function load() {
  const sb = db();
  const [t, c, p] = await Promise.all([
    sb.from('tasks').select('id,data'),
    sb.from('config').select('data').eq('id', 'main').maybeSingle(),
    sb.from('projects').select('id,name'),
  ]);
  if (t.error) throw t.error;
  const apps = [];
  (p.data || []).forEach(r => { apps[r.id] = r.name; });
  return { tasks: t.data.map(r => ({ ...r.data, id: r.id })), cfg: (c.data && c.data.data) || {}, apps };
}
export async function saveTask(t) {
  const { id, ...data } = t;
  const { error } = await db().from('tasks').update({ data }).eq('id', id);
  if (error) throw error;
}

// --- reguły
export const appName = (apps, i) => i === -1 ? 'Budżet i ogólne' : (apps[i] || 'Tool ' + (Number(i) + 1));
export const isOpen = t => t.status === 'todo' || t.status === 'doing';
export const isLate = t => isOpen(t) && !!t.due && daysTo(t.due) < 0;
export const isAsap = t => isOpen(t) && !t.due && t.type === 'bug';
const PR = { P0: 0, P1: 1, P2: 2, P3: 3 };

export function pick(tasks, max = 12) {
  const L = tasks.filter(isOpen).filter(t =>
    t.prio === 'P0' || t.prio === 'P1' || t.type === 'bug' || isLate(t) || (t.due && daysTo(t.due) <= 2));
  L.sort((a, b) =>
    (PR[a.prio] ?? 2) - (PR[b.prio] ?? 2) ||
    (Number(isLate(b) || isAsap(b)) - Number(isLate(a) || isAsap(a))) ||
    ((a.rank ?? 99) - (b.rank ?? 99)) ||
    (a.due || '9999').localeCompare(b.due || '9999'));
  return L.slice(0, max);
}

export function plural(n, one, few, many) {
  if (n === 1) return one;
  const d = n % 10, h = n % 100;
  return d >= 2 && d <= 4 && !(h >= 12 && h <= 14) ? few : many;
}
export const zadan = n => `${n} ${plural(n, 'zadanie', 'zadania', 'zadań')}`;
export const kryt = n => `${n} ${plural(n, 'krytyczne', 'krytyczne', 'krytycznych')}`;

export function dailySubject(L) {
  if (L.length === 1) return `Marcin, jedno zadanie na dziś: ${L[0].title}`;
  const K = L.filter(t => t.prio === 'P0').length, late = L.filter(isLate).length;
  let s = `Marcin, ${zadan(L.length)} na dziś`;
  if (K) s += ` — w tym ${kryt(K)}`;
  if (late) s += `, ${late} po terminie`;
  return s;
}

function instruction(desc) {
  if (!desc) return '';
  const first = desc.split(/\n\s*\n/)[0].trim();
  let out = first.split(/(?<=(?<!\b(?:[Nn]p|[Oo]k|[Tt]j|in|itp|[Mm]in|szt|godz|ul|ew|wg|tzw|ang|pkt|nr))[.!?])\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ„"(])/).slice(0, 2).join(' ');
  if (out.length > 320) out = out.slice(0, 317) + '…';
  return out;
}
function where(t, apps) {
  const name = appName(apps, t.app);
  // tylko adresy aplikacji (serwer BMI, Manus), nie domeny sklepów czy konkurencji
  const m = (t.desc || '').match(/\b(?:https?:\/\/)?(?:seocontent\.bmigroup\.com|[a-z0-9-]+\.manus\.space)(?:\/[^\s,;)”"]*)?/i);
  return m ? `${name} — ${m[0].replace(/[.,…]+$/, '')}` : name;
}
export function taskBlock(t, i, apps) {
  const dod = (t.dod || []).filter(x => !x.ok).map(x => '- ' + x.t);
  const dl = t.due ? fmtD(t.due) + (isLate(t) ? ' — PO TERMINIE' : '') : (t.type === 'bug' ? 'ASAP — na już' : 'bez deadline');
  return [
    `${i + 1}. ${t.ref ? t.ref + ' ' : ''}${t.title}`,
    `Co zrobić: ${instruction(t.desc)}`.trim(),
    ...dod,
    `Gdzie: ${where(t, apps)}`,
    `Deadline: ${dl}`,
    APP_URL() ? `Link: ${APP_URL()}#t-${t.id}` : '',
  ].filter(Boolean).join('\n');
}
export function mailBody(intro, L, apps) {
  return ['Hej Marcin,', '', intro, '', ...(L.length ? [L.map((t, i) => taskBlock(t, i, apps)).join('\n\n'), ''] : []), 'Darek'].join('\n');
}

// --- wysyłka (Gmail, hasło do aplikacji)
export async function sendMail(to, subject, text) {
  if (env('DRY_RUN')) { console.log(`--- DRY RUN: do ${to}\nTemat: ${subject}\n\n${text}\n---`); return; }
  if (!env('GMAIL_USER') || !env('GMAIL_APP_PASSWORD')) throw new Error('Brak GMAIL_USER lub GMAIL_APP_PASSWORD w sekretach GitHuba.');
  const tr = nodemailer.createTransport({ service: 'gmail', auth: { user: env('GMAIL_USER'), pass: env('GMAIL_APP_PASSWORD') } });
  await tr.sendMail({ from: env('GMAIL_USER'), to, subject, text });
}
export const coderEmail = cfg => env('CODER_EMAIL', cfg.email || '');
