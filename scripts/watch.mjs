// Co godzinę: czy koder zamknął zadania? Jeśli tak — podnieś priorytety kolejnym i od razu wyślij nową listę.
import { db, load, saveTask, pick, isOpen, isLate, mailBody, sendMail, coderEmail, zadan, kryt, plural } from './lib.mjs';

const sb = db();
const { tasks, cfg, apps } = await load();
const metaRow = await sb.from('meta').select('data').eq('id', 'watch').maybeSingle();
if (metaRow.error) throw metaRow.error;
const meta = (metaRow.data && metaRow.data.data) || { closed: [] };
const before = new Set(meta.closed || []);
const closedNow = tasks.filter(t => t.status === 'review' || t.status === 'done').map(t => t.id);
const newly = tasks.filter(t => closedNow.includes(t.id) && !before.has(t.id));

const changed = new Set();
for (const t of tasks) if (t.status === 'done' && !t.doneAt) { t.doneAt = Date.now(); changed.add(t); }

if (!newly.length) {
  for (const t of changed) await saveTask(t);
  await sb.from('meta').upsert({ id: 'watch', data: { ...meta, closed: closedNow, lastRun: new Date().toISOString() } });
  console.log('Nic nowego nie zamknięto.');
  process.exit(0);
}

// 1. bugi są zawsze krytyczne
const promoted = [];
for (const t of tasks) if (isOpen(t) && t.type === 'bug' && t.prio !== 'P0') { promoted.push([t, t.prio, 'P0']); t.prio = 'P0'; changed.add(t); }

// 2. w każdym projekcie min. 3 otwarte P0 i 3 otwarte P1
const cmp = (a, b) => Number(isLate(b)) - Number(isLate(a)) || (a.due || '9999').localeCompare(b.due || '9999') || (a.rank ?? 99) - (b.rank ?? 99);
for (const app of [...new Set(tasks.map(t => t.app))]) {
  for (const [from, to] of [['P1', 'P0'], ['P2', 'P1']]) {
    const inTo = () => tasks.filter(t => t.app === app && isOpen(t) && t.prio === to);
    const cand = tasks.filter(t => t.app === app && isOpen(t) && t.prio === from).sort(cmp);
    while (inTo().length < 3 && cand.length) {
      const t = cand.shift();
      const maxRank = Math.max(0, ...inTo().map(x => x.rank ?? 0));
      promoted.push([t, from, to]); t.prio = to; t.rank = maxRank + 1; t.updated = Date.now(); changed.add(t);
    }
  }
}
for (const t of changed) await saveTask(t);
await sb.from('meta').upsert({ id: 'watch', data: { ...meta, closed: closedNow, lastRun: new Date().toISOString() } });

// 3. mail
const to = coderEmail(cfg);
if (!to) throw new Error('Brak adresu kodera: wpisz go w Ustawieniach aplikacji albo w sekrecie CODER_EMAIL.');
const L = pick(tasks);
const refs = newly.map(t => t.ref || t.title);
const n = newly.length, K = L.filter(t => t.prio === 'P0').length;
const subject = L.length
  ? `Marcin, dzięki za ${zadan(n)} — nowa lista: ${zadan(L.length)}${K ? `, w tym ${kryt(K)}` : ''}`
  : `Marcin, dzięki za ${zadan(n)} — wszystko zamknięte`;
let intro = `Dzięki za ${refs.length > 1 ? refs.slice(0, -1).join(', ') + ' i ' + refs.at(-1) : refs[0]} — ${plural(n, 'zamknięte', 'zamknięte', 'zamknięte')}.`;
if (promoted.length) intro += `\nWskakują wyżej: ${promoted.map(([t]) => `${t.ref ? t.ref + ' ' : ''}${t.title}`).join(', ')}.`;
if (L.length) intro += '\nNowa lista poniżej — zrobione punkty odklikaj w toolu.';
await sendMail(to, subject, mailBody(intro, L, apps));
console.log(`Zamknięte: ${refs.join(', ')} | Podniesione: ${promoted.map(([t, a, b]) => `${t.ref || t.id} ${a}→${b}`).join(', ') || 'brak'} | Mail: ${subject}`);
