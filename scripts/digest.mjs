// Poranny mail do kodera: najważniejsze zadania na dziś.
import { load, pick, dailySubject, mailBody, sendMail, coderEmail } from './lib.mjs';

const { tasks, cfg, apps } = await load();
const L = pick(tasks);
if (!L.length) { console.log('Brak otwartych zadań do maila — nic nie wysyłam.'); process.exit(0); }
const to = coderEmail(cfg);
if (!to) throw new Error('Brak adresu kodera: wpisz go w Ustawieniach aplikacji albo w sekrecie CODER_EMAIL.');
const subject = dailySubject(L);
await sendMail(to, subject, mailBody('Na dziś najważniejsze są te zadania. Zrobione punkty odklikaj w toolu — link jest przy każdym zadaniu.', L, apps));
console.log(`Wysłano do ${to}: ${subject} (${L.length} zadań)`);
