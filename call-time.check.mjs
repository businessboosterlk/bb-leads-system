// call-time.check.mjs (21 Dec 2026). A call time in the Log activity note fills the follow-up and moves the open one.
//   node call-time.check.mjs [folder]     exit 0 = PASS. Real page, pretend Supabase: nothing real is read or written.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import { chromium } from '/Users/thulaibhassen/bb-systems/batch/node_modules/playwright/index.mjs';
const dir = path.resolve(process.argv[2] || new URL('.', import.meta.url).pathname), shots = process.env.SHOTS;
let bad = 0, n = 0;
const ok = (t, c, x = '') => { n++; if (!c) bad++; console.log((c ? 'PASS  ' : 'FAIL  ') + t + (x !== '' ? '  [' + x + ']' : '')); };
const done = () => { console.log(`\n${n - bad} of ${n} passed`); process.exit(bad ? 1 : 0); };

/* ---------- 1. the parser. Monday 21 December 2026, 10:00 unless a line says otherwise ---------- */
const box = {}; box.globalThis = box; vm.createContext(box);
vm.runInContext(fs.readFileSync(dir + '/call-time.js', 'utf8'), box);
const at = (h, m = 0, d = 21) => new Date(2026, 11, d, h, m);
const read = (text, now = at(10)) => { const r = box.CallTime.parse(text, now); return r ? r.date.slice(8) + ' ' + r.time : 'nothing'; };
const give = [
  ['She told to call today After 5 PM', '21 17:00'], ['call after 6pm', '21 18:00'], ['call me at 5.30 p.m.', '21 17:30'],
  ['Call at 17:15', '21 17:15'], ['call after 5', '21 17:00'], ['call tomorrow at 10', '22 10:00'], ['call on Saturday 11am', '26 11:00'],
  // bare hours
  ['call at 1', '21 13:00'], ['call at 6', '21 18:00'], ['call at 11', '21 11:00'], ['call at 12', '21 12:00'], ['call tomorrow at 7', '22 07:00'],
  ['call at 8 in the evening', '21 20:00'], ['call me tonight at 8', '21 20:00'], ['ring her around 4', '21 16:00'], ['speak to him at 3 tomorrow', '22 15:00'],
  // shapes people and speech to text use
  ['Call after 5 P.M. She is busy now', '21 17:00'], ['call at 530pm', '21 17:30'], ['call 5.30', '21 17:30'], ['call between 4 and 5pm', '21 16:00'],
  ['Callback day after tomorrow at 11', '23 11:00'], ['call on Monday at 9am', '28 09:00'], ['free after 5pm', '21 17:00'],
  ['Called at 2pm, no answer. Call at 6pm', '21 18:00'], ['She called back and asked us to ring at 4', '21 16:00'],
  ['call around 4ish', '21 16:00'], ['call after the shop opens at 11am', '21 11:00'],
  ['call 070 000 0000 after 5', '21 17:00'], ['call after 5, she wants 5 posts', '21 17:00'], ['call tomorrow at 10, budget 5 lakhs', '22 10:00'],
];
for (const [t, want] of give) ok('gives ' + want + ' for "' + t + '"', read(t) === want, read(t));
const none = [
  'call after 2 days', 'call next week', 'she wants 5 posts', 'budget at 5 lakhs', 'called at 2pm, no answer', 'call after 5th',
  '+94 70 000 0000', 'call 070 000 0000', '0700000000', 'call at 0700000000',
  // wrong alerts worse than none
  'call after 5 months', 'call in 2 to 3 days', 'call after 2 to 3 weeks', 'call next week at 5pm', 'call on the 25th at 5pm', 'call on 28 December at 5pm',
  'call before 5pm', 'do not call after 5pm', 'spoke yesterday at 5pm', 'met her at 3pm', 'we had a call at 3pm', 'call about 5 posts',
  'price is 2.50 per post', 'call, budget Rs 5', 'she has 3 branches', 'call her, 5 people in the team', '',
  'open 9am to 5pm', 'we close at 6pm', 'call 1 week later at 5pm', 'call after Christmas at 5pm', 'call in January at 10am',
];
for (const t of none) ok('gives nothing for "' + t + '"', read(t) === 'nothing', read(t));
ok('something to send by a time is not a call', read('I will send it by 5pm') === 'nothing' && read('share the quote by 4pm') === 'nothing');
ok('a send and a call: the call time', read('send the proposal and call her at 5pm') === '21 17:00', read('send the proposal and call her at 5pm'));
ok('passed today, no day word: nothing', read('call after 5', at(17, 30)) === 'nothing' && read('call at 17:15', at(18)) === 'nothing');
ok('opening hours logged early: nothing', read('open 9am to 5pm', at(8)) === 'nothing' && read('shop opens at 9am', at(8)) === 'nothing');
ok('the very minute counts as passed', read('call at 10') === 'nothing');
ok('"today" typed: kept and marked as passed', box.CallTime.parse('call today after 5', at(17, 10))?.passed === true);
ok('tomorrow is never "passed"', read('call tomorrow at 10', at(18)) === '22 10:00');
ok('a weekday that is today means next week', read('call on Monday 3pm') === '28 15:00');
ok('month and year roll over', read('call tomorrow at 10', new Date(2026, 11, 31, 9)) === '01 10:00');
if (bad) done();

/* ---------- 2. the sheet, in a real browser ---------- */
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const b = await chromium.launch(), wait = ms => new Promise(r => setTimeout(r, ms));
for (const [name, opt] of [['desk', { viewport: { width: 1440, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
  const sent = []; let id = 900, failPatch = 0;
  const lead = (i, nm) => ({ id: i, name: nm, contact_name: nm, stage: 'contacted', status: 'active', owner: 'th', source: 'social_media', tags: [], temperature: 'warm', contact_phone: null, created_at: '2026-12-20T09:00:00Z', updated_at: '2026-12-20T09:00:00Z' });
  const fu = (i, p, d, t, note) => ({ id: i, pipeline_id: p, due_date: d, due_time: t, note, is_done: false });
  const db = { pipeline: [lead(100, 'Test Lead One'), lead(101, 'Test Lead Two'), lead(102, 'Test Lead Three')], lead_activities: [],
    lead_follow_ups: [fu(1, 100, '2026-12-30', '10:00', 'Later one'), fu(2, 100, '2026-12-23', '10:00', 'Old note'), fu(3, 102, '2026-12-23', '10:00', 'Third note'), fu(4, 101, '2026-12-22', '10:00', 'Send the meeting reminder on WhatsApp. The meeting is on Wednesday')] };
  const c = await b.newContext({ ...opt, serviceWorkers: 'block' });
  await c.route('**/*', async r => { const q = r.request(), u = new URL(q.url());
    if (u.host === 'leads.test') { const f = dir + (u.pathname === '/' ? '/index.html' : u.pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.png') ? 'image/png' : 'text/html', body: fs.readFileSync(f) }); }
    if (/jsdelivr|googleapis|gstatic/.test(u.host)) return r.continue();
    if (!/supabase\.co$/.test(u.host)) return r.abort();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: H, body: '' });
    const J = (o, s = 200) => r.fulfill({ status: s, headers: H, contentType: 'application/json', body: JSON.stringify(o) }).catch(() => {});
    const t = u.pathname.replace('/rest/v1/', ''), rows = db[t]; if (!rows) return J([]);
    if (q.method() === 'PATCH') { const d = JSON.parse(q.postData()), i = +(u.searchParams.get('id') || '').slice(3); sent.push(['PATCH', t, i, d]);
      if (failPatch && t === 'lead_follow_ups') return J({ message: 'refused' }, failPatch); const x = rows.find(z => z.id === i); Object.assign(x, d); return J([x]); }
    if (q.method() === 'POST') { const d = JSON.parse(q.postData()), x = { id: ++id, is_done: false, created_at: new Date().toISOString(), ...d }; sent.push(['POST', t, x.id, d]); rows.push(x); return J([x]); }
    return J(rows); });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.setFixedTime(at(10));
  await p.goto('https://leads.test/', { waitUntil: 'load' });
  await p.evaluate(async () => { currentUser = { name: 'Thulaib', code: 'th', role: 'CEO' }; authToken = 'x'; ensureFreshToken = async () => true; await showApp(); });
  await wait(500);
  const T = s => name + ': ' + s;
  const sheet = () => p.evaluate(() => ({ d: act_fuDate.value, t: act_fuTime.value, on: act_schedFu.checked, line: act_fuRead.hidden ? '' : act_fuRead.textContent }));
  const open = async i => { await p.evaluate(i => openLogActivity(i), i); await wait(250); };
  const save = async () => { sent.length = 0; await p.locator('#activityModal .btn-primary', { hasText: 'Log Activity' }).click(); await wait(800); return sent.filter(x => x[1] === 'lead_follow_ups'); };
  const note = s => p.fill('#act_summary', s);

  await open(100);
  let s = await sheet(); ok(T('sheet opens with its own defaults and no line'), s.d === '2026-12-23' && s.t === '10:00' && s.on && !s.line, JSON.stringify(s));
  await p.click('#act_schedFu'); await p.click('#act_schedFu');/* a hand edit: the note must now leave the sheet alone */
  await note('call after 5'); s = await sheet(); ok(T('after he has touched the follow-up the note does not overwrite'), s.t === '10:00' && !s.line, JSON.stringify(s));
  await open(100);
  await p.locator('#act_summary').pressSequentially('She told to call today After 5 PM', { delay: 10 }); s = await sheet();
  ok(T('typing fills today 17:00 with the line'), s.d === '2026-12-21' && s.t === '17:00' && s.on && s.line === 'Call alert set from your note: Today at 17:00', JSON.stringify(s));
  ok(T('the line is on screen, inside the sheet, no sideways scroll'), await p.evaluate(() => { act_fuRead.scrollIntoView({ block: 'center' }); const r = act_fuRead.getBoundingClientRect(), m = act_fuRead.closest('.modal'); return r.height > 0 && r.left >= 0 && r.right <= innerWidth && m.scrollWidth <= m.clientWidth; }));
  if (shots) await p.screenshot({ path: `${shots}/call-time-${name}.png` });
  await note('She told to call'); s = await sheet(); ok(T('phrase removed: defaults come back'), s.d === '2026-12-23' && s.t === '10:00' && !s.line, JSON.stringify(s));
  await note(''); await p.fill('#act_next', 'call tomorrow at 10'); s = await sheet(); ok(T('Next step is read too'), s.d === '2026-12-22' && s.t === '10:00' && s.line.endsWith('Tomorrow at 10:00'), JSON.stringify(s));
  await p.fill('#act_next', ''); await note('call at 10pm'); s = await sheet(); ok(T('outside alert hours it does not promise an alert'), s.t === '22:00' && /No call alert at that hour/.test(s.line), s.line);
  await note('call after 6pm'); await p.fill('#act_fuTime', '18:30'); await note('call after 6pm please'); s = await sheet();
  ok(T('hand edited time stays'), s.t === '18:30' && !s.line, JSON.stringify(s));
  await note('nothing here'); s = await sheet(); ok(T('phrase removed after a hand edit: his time stays'), s.t === '18:30', JSON.stringify(s));

  // save: the open follow-up moves, the earliest one, its note kept
  await open(100); await note('She told to call today After 5 PM'); let w = await save();
  ok(T('save PATCHes the earliest open follow-up, no POST'), w.length === 1 && w[0][0] === 'PATCH' && w[0][2] === 2, JSON.stringify(w.map(x => x[0] + ' ' + x[2])));
  ok(T('only date and time sent, old note kept'), w[0] && JSON.stringify(w[0][3]) === '{"due_date":"2026-12-21","due_time":"17:00"}', w[0] && JSON.stringify(w[0][3]));
  ok(T('the app copy keeps step'), await p.evaluate(() => { const f = allFollowUps.find(f => f.id === 2); return f.due_date === '2026-12-21' && f.due_time === '17:00' && f.note === 'Old note' && allFollowUps.filter(f => f.pipeline_id === 100).length === 2; }));
  await open(100); await note('call after 6pm'); await p.fill('#act_next', 'Send the price list'); w = await save();
  ok(T('next step filled: the note is replaced'), w.length === 1 && w[0][0] === 'PATCH' && w[0][3].note === 'Send the price list', JSON.stringify(w));
  await open(100); await note('call after 6pm'); await p.fill('#act_next', 'x'); await p.fill('#act_fuNote', 'Ring the owner'); await p.fill('#act_fuTime', '18:45'); w = await save();
  ok(T('time adjusted by hand still moves, with the follow-up note'), w.length === 1 && w[0][0] === 'PATCH' && w[0][3].due_time === '18:45' && w[0][3].note === 'Ring the owner', JSON.stringify(w));
  await open(101); await note('call after 5'); w = await save();
  ok(T('only a meeting reminder open: it stays and one new one is added'), w.length === 1 && w[0][0] === 'POST' && w[0][3].due_time === '17:00' && w[0][3].due_date === '2026-12-21', JSON.stringify(w));
  // nothing read: exactly as before
  await open(102); s = await sheet(); ok(T('the next sheet starts clean'), s.t === '10:00' && !s.line, JSON.stringify(s));
  await note('she wants 5 posts'); w = await save();
  ok(T('nothing read: a new follow-up with the defaults, as before'), w.length === 1 && w[0][0] === 'POST' && w[0][3].due_date === '2026-12-23' && w[0][3].due_time === '10:00' && w[0][3].note === 'Follow up', JSON.stringify(w));
  await open(102); await note('call after 5'); await p.click('#act_schedFu'); w = await save();
  ok(T('follow-up unticked: nothing written to follow-ups'), w.length === 0, JSON.stringify(w));
  failPatch = 500; await open(102); await note('call after 5'); w = await save();
  ok(T('a refused move says so and adds nothing'), w.length === 1 && w[0][0] === 'PATCH' && (await p.textContent('#toast')).includes('did not move'), await p.textContent('#toast'));
  failPatch = 0;
  // the other two ways words arrive
  await p.evaluate(() => allActivities.unshift({ id: 5000, pipeline_id: 100, type: 'call', outcome: 'neutral', summary: 'Asked to call after 4pm', logged_by: 'THULAIB' }));
  await open(100); await p.locator('.recent-note', { hasText: 'after 4pm' }).click(); s = await sheet(); ok(T('tapping a recent note reads it'), s.t === '16:00', JSON.stringify(s));
  await p.evaluate(() => closeModal('activityModal'));
  ok(T('no page errors'), !errs.length, errs.slice(0, 2).join(' | '));
  // voice: a pretend speech engine drives the app's own mic code
  const v = await c.newPage(); await v.clock.setFixedTime(at(10));
  await v.addInitScript(() => { const F = class { start() { window.__rec = this; } stop() {} }; window.SpeechRecognition = F; window.webkitSpeechRecognition = F; });
  await v.goto('https://leads.test/', { waitUntil: 'load' });
  await v.evaluate(async () => { currentUser = { name: 'Thulaib', code: 'th', role: 'CEO' }; authToken = 'x'; ensureFreshToken = async () => true; await showApp(); });
  await wait(500); await v.evaluate(() => openLogActivity(100)); await wait(250);
  await v.locator('.mic-btn[data-for="act_summary"]').click();
  await v.evaluate(() => { const r = [{ transcript: 'call me at 5.30 p.m.' }]; r.isFinal = true; __rec.onresult({ resultIndex: 0, results: [r] }); });
  ok(T('a spoken note is read'), await v.evaluate(() => act_fuTime.value === '17:30' && !act_fuRead.hidden));
  // last, because it signs the page out: a move refused for a dead session
  failPatch = 403; await v.evaluate(() => closeModal('activityModal')); await v.evaluate(() => openLogActivity(100)); await wait(250);
  const verr = []; v.on('pageerror', e => verr.push(e.message));
  await v.fill('#act_summary', 'call after 5'); sent.length = 0; await v.locator('#activityModal .btn-primary', { hasText: 'Log Activity' }).click(); await wait(900);
  ok(T('a dead session on the move: sign-in message stays, sheet shut, nothing added, no error'),
    !verr.length && (await v.textContent('#toast')).includes('Session ended') && await v.evaluate(() => !activityModal.classList.contains('open')) && !sent.some(x => x[0] === 'POST' && x[1] === 'lead_follow_ups'), verr.join(' | '));
  await c.close();
}
await b.close(); done();
