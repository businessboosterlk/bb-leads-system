// live-refresh.check.mjs (21 Dec 2026). The board updates itself, and the reload button works, without disturbing anyone.
//   node live-refresh.check.mjs [folder]     exit 0 = PASS. Real page, real sign-in library, pretend Supabase: nothing real is read or written.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from '/Users/thulaibhassen/bb-systems/batch/node_modules/playwright/index.mjs';
const dir = path.resolve(process.argv[2] || new URL('.', import.meta.url).pathname), shots = process.env.SHOTS;
const src = fs.readFileSync(dir + '/live-refresh.js', 'utf8'); let bad = 0, n = 0;
const ok = (t, c, x = '') => { n++; if (!c) bad++; console.log((c ? 'PASS  ' : 'FAIL  ') + t + (x !== '' ? '  [' + x + ']' : '')); };
ok('checks every 15 seconds', /EVERY=15000/.test(src));
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'content-range' };
const e64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = () => e64({ alg: 'HS256', typ: 'JWT' }) + '.' + e64({ sub: '00000000-0000-0000-0000-000000000001', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }) + '.c2ln';
const TAG = 'BB | LEAD FORM | SOCIAL | SET 2 DEC 2026', day = new Date().toLocaleDateString('en-CA');
const b = await chromium.launch(), wait = ms => new Promise(r => setTimeout(r, ms));
for (const [name, opt] of [['desk', { viewport: { width: 1440, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
  let t0 = Date.now(), full = 0, small = 0, mode = 'ok', slow = 0, id = 200;
  const stamp = () => new Date(t0 += 1000).toISOString();
  const lead = (i, nm, stage = 'new_lead') => ({ id: i, name: nm, contact_name: nm, stage, status: 'active', owner: 'th', source: 'social_media', tags: [TAG, 'meta-lead-form'], temperature: 'warm', contact_phone: '+9477000' + i, created_at: stamp(), updated_at: stamp(), stage_changed_at: stamp() });
  const db = { pipeline: Array.from({ length: 12 }, (_, i) => lead(100 + i, 'Test Lead ' + i)), lead_activities: [], lead_follow_ups: [{ id: 1, pipeline_id: 100, due_date: day, due_time: '14:00', note: 'First call', is_done: false }] };
  const c = await b.newContext({ ...opt, serviceWorkers: 'block' });
  // every history entry added is written down with who asked for it: the updater must never be the one
  await c.addInitScript(() => { window.__push = []; const o = history.pushState; history.pushState = function () { window.__push.push(new Error().stack); return o.apply(this, arguments); }; });
  await c.route('**/*', async r => { const q = r.request(), u = new URL(q.url());
    if (u.host === 'leads.test') { const f = dir + (u.pathname === '/' ? '/index.html' : u.pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      let body = fs.readFileSync(f); if (f.endsWith('live-refresh.js')) body = src.replace('EVERY=15000', 'EVERY=1500');
      return r.fulfill({ contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.png') ? 'image/png' : 'text/html', body }); }
    if (/jsdelivr|googleapis|gstatic/.test(u.host)) return r.continue();
    if (!/supabase\.co$/.test(u.host)) return r.abort();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: H, body: '' });
    const J = (o, s = 200, h = {}) => r.fulfill({ status: s, headers: { ...H, ...h }, contentType: 'application/json', body: JSON.stringify(o) }).catch(() => {});
    if (u.pathname === '/auth/v1/token') return J({ access_token: jwt(), refresh_token: 'rt', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: '00000000-0000-0000-0000-000000000001', aud: 'authenticated', email: 'check@example.test' } });
    const t = u.pathname.replace('/rest/v1/', ''), rows = db[t]; if (!rows) return J([]);
    if (q.method() === 'PATCH') { const x = rows.find(z => 'eq.' + z.id === u.searchParams.get('id')); Object.assign(x, JSON.parse(q.postData()), { updated_at: stamp() }); return J([x]); }
    if (q.method() === 'POST') { const x = { id: ++id, is_done: false, created_at: stamp(), ...JSON.parse(q.postData()) }; rows.push(x); return J([x]); }
    if (mode === '500') return J({ message: 'down' }, 500); if (mode === '401') return J({ message: 'JWT' }, 401);
    const sel = u.searchParams.get('select'); let out = mode === 'empty' ? [] : rows.slice();
    if (sel === '*') full++; else small++;
    if (u.searchParams.get('is_done')) out = out.filter(z => !z.is_done);
    if (/^updated_at/.test(u.searchParams.get('order') || '')) out.sort((a, z) => z.updated_at < a.updated_at ? -1 : 1); else if (u.searchParams.get('order') === 'id.desc') out.sort((a, z) => z.id - a.id);
    const total = out.length; if (u.searchParams.get('limit')) out = out.slice(0, +u.searchParams.get('limit'));
    out = JSON.parse(JSON.stringify(out)); if (slow && sel === '*') await wait(slow);
    return J(out, 200, { 'content-range': '0-0/' + total }); });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://leads.test/?camp=' + encodeURIComponent(TAG.toLowerCase()), { waitUntil: 'load' });
  await p.evaluate(async () => { const { data } = await sbClient.auth.signInWithPassword({ email: 'check@example.test', password: 'x' }); authToken = data.session.access_token; currentUser = { name: 'Thulaib', code: 'th', role: 'CEO' }; await showApp(); nav('pipeline'); });
  const has = s => p.evaluate(s => !!document.querySelector('.page.active') && document.querySelector('.page.active').innerText.includes(s), s);
  const T = s => name + ': ' + s, add = (nm, st) => { const l = lead(++id, nm, st); db.pipeline.push(l); return l; };
  const hist = await p.evaluate(() => history.length), base = await p.evaluate(() => window.__push.length);
  await wait(3500); ok(T('nothing new means no full reload'), full === 3 && small >= 3, full + ' full, ' + small + ' small');
  await p.evaluate(() => { document.querySelector('.pipe-col-body').scrollTop = 40; pipeFilter.q = ''; });
  const st = await p.evaluate(() => document.querySelector('.pipe-col-body').scrollTop);
  add('Impact Check'); await wait(3500);
  ok(T('a lead added elsewhere appears by itself'), await has('Impact Check'));
  ok(T('the campaign filter and column scroll stay'), await p.evaluate(s => lvCamp.includes('set 2 dec') && document.querySelector('.pipe-col-body').scrollTop === s, st));
  if (shots) await p.screenshot({ path: `${shots}/${name}.png` });
  db.pipeline[0].stage = 'contacted'; db.pipeline[0].updated_at = stamp(); await wait(3500);
  ok(T('a move made elsewhere shows by itself'), await p.evaluate(() => !!document.querySelector('.pipe-col-body[data-stage="contacted"] [data-id="100"]')));
  ok(T('follow-up badge right'), await p.evaluate(() => document.getElementById('sbFuBadge').textContent === '1'));
  db.lead_follow_ups[0].is_done = true; await wait(3500);
  ok(T('a follow-up ticked elsewhere clears'), await p.evaluate(() => document.getElementById('sbFuBadge').style.display === 'none'));
  // a sheet open: hold, then catch up
  await p.evaluate(() => openAddLead()); await p.fill('#al_name', 'half typed'); add('While Typing'); await wait(3500);
  ok(T('nothing moves while a form is open'), !(await has('While Typing')) && await p.inputValue('#al_name') === 'half typed');
  await p.evaluate(() => closeModal('addLeadModal')); await wait(2500);
  ok(T('it catches up when the form closes'), await has('While Typing'));
  await p.evaluate(() => pipeToggleSelect(true)); add('While Selecting'); await wait(3000);
  const held = !(await has('While Selecting')); await p.evaluate(() => pipeToggleSelect(false)); await wait(2500);
  ok(T('select mode holds it, then it catches up'), held && await has('While Selecting'));
  await p.focus('#pipeSearch'); await p.keyboard.type('Late'); add('Late Search'); await wait(3500);
  ok(T('typing in search keeps the words and the cursor'), await has('Late Search') && await p.evaluate(() => document.activeElement.id === 'pipeSearch' && document.activeElement.value === 'Late'));
  await p.fill('#pipeSearch', '');
  if (name === 'desk') { const bx = await p.locator('.pipe-card').first().boundingBox(); await p.mouse.move(bx.x + 40, bx.y + 30); await p.mouse.down(); await p.mouse.move(bx.x + 90, bx.y + 60, { steps: 5 }); add('While Dragging'); await wait(3500);
    const h = !(await has('While Dragging')) && await p.evaluate(() => !!document.querySelector('.pipe-ghost')); await p.keyboard.press('Escape'); await p.mouse.up(); await wait(2500);
    ok(T('a drag is never broken'), h && await has('While Dragging')); }
  // failures
  const cards = await p.locator('.pipe-card').count(); mode = '500'; await wait(3000);
  ok(T('database down: leads stay and nobody is signed out'), await p.locator('.pipe-card').count() === cards && await p.evaluate(() => !!currentUser));
  if (name === 'desk') ok(T('and it says so'), (await p.textContent('#lrWhen')).includes('Not updating'));
  mode = '401'; await wait(3000); ok(T('a refused background check does not sign out'), await p.evaluate(() => !!currentUser));
  mode = 'empty'; await wait(3000); await p.click(name === 'desk' ? '#reloadBtn' : '.mobile-header .lr-btn'); await wait(1200);
  ok(T('an empty answer never wipes the board, even from the button'), await p.locator('.pipe-card').count() === cards);
  mode = 'ok'; add('After Outage'); await wait(3500); ok(T('it recovers by itself'), await has('After Outage'));
  // a save that overlaps a read must win
  slow = 1500; add('Trigger'); await wait(1700); await p.evaluate(() => moveLeadStage(101, 'on_hold')); await wait(1200);
  const mid = await p.evaluate(() => allLeads.find(l => l.id === 101).stage); await wait(4000); slow = 0;
  ok(T('your own move is never undone by a late read'), mid === 'on_hold' && await p.evaluate(() => allLeads.find(l => l.id === 101).stage) === 'on_hold');
  // the button, on every page
  await wait(2500); const btn = name === 'desk' ? '#reloadBtn' : '.mobile-header .lr-btn', bb = await p.locator(btn).boundingBox();
  ok(T('button is on screen and big enough'), bb && bb.width >= 38 && bb.height >= 38 && bb.x + bb.width <= opt.viewport.width, bb && Math.round(bb.width) + 'x' + Math.round(bb.height));
  await p.evaluate(() => { window.__ck = LR.check; }); add('By Button'); const f0 = full; await p.click(btn); await wait(1500);
  ok(T('the button brings in a new lead'), await has('By Button') && full >= f0 + 3); await wait(1500);
  for (const pg of ['dashboard', 'leads', 'revenue', 'analytics', 'hours', 'agents', 'pkglinks', 'pflinks', 'playbook']) { await p.evaluate(x => nav(x), pg); const f1 = full; await p.click(btn); await wait(900); ok(T('button works on ' + pg), full >= f1 + 3 && await p.evaluate(x => document.getElementById('page-' + x).classList.contains('active') && document.querySelector('.lr-spin') === null, pg)); }
  await p.evaluate(() => nav('leads')); add('On All Leads'); await wait(3500); ok(T('All Leads updates too, count included'), await has('On All Leads') && await p.evaluate(() => +document.querySelector('#page-leads h1 span').textContent === visibleLeads().length));
  mode = '500'; await p.click(btn); await wait(900); ok(T('button says when it cannot reload'), (await p.textContent('#toast')).includes('Could not reload')); mode = 'ok';
  const push = await p.evaluate(() => window.__push), mine = push.filter(s => /live-refresh/.test(s)).length, grew = await p.evaluate(() => history.length) - hist;
  ok(T('Back is untouched: every new entry came from a sheet the test opened'), !mine && grew <= push.length - base, grew + ' new, ' + mine + ' by the updater');
  const own = errs.filter(e => !/BroadcastChannel/.test(e)); ok(T('no page errors'), !own.length, own.slice(0, 2).join(' | ')); await c.close();
}
await b.close(); console.log(`\n${n - bad} of ${n} passed`); process.exit(bad ? 1 : 0);
