// signout.check.mjs (15 Dec 2026, Command Centre L-CC-054). Leaving Leads must end Leads only, never the same person's Command Centre.
//   node signout.check.mjs [index.html]     exit 0 = PASS, 1 = FAIL. Real page and the real sign-in library, pretend Supabase.
import fs from 'node:fs';
import { chromium } from '/Users/thulaibhassen/bb-systems/batch/node_modules/playwright/index.mjs';
const html = fs.readFileSync(process.argv[2] || new URL('./index.html', import.meta.url).pathname, 'utf8');
const b = await chromium.launch(), c = await b.newContext({ serviceWorkers: 'block' }), outs = []; let signed = 0;
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const jwt = () => { const e = o => Buffer.from(JSON.stringify(o)).toString('base64url'); return e({ alg: 'HS256', typ: 'JWT' }) + '.' + e({ sub: '00000000-0000-0000-0000-000000000001', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }) + '.c2ln'; };
await c.route('**/*', async r => { const q = r.request(), u = new URL(q.url());
  if (u.host === 'leads.test') return u.pathname === '/' ? r.fulfill({ contentType: 'text/html', body: html }) : r.fulfill({ status: 404, body: '' });
  if (/jsdelivr|cdnjs|unpkg/.test(u.host)) return r.continue();
  if (!/supabase\.co$/.test(u.host)) return r.abort();
  if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: H, body: '' });
  if (u.pathname === '/auth/v1/logout') { outs.push(u.searchParams.get('scope') || 'none given, so everywhere'); return r.fulfill({ status: 204, headers: H, body: '' }); }
  if (u.pathname === '/auth/v1/token') { signed++; return r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify({ access_token: jwt(), refresh_token: 'rt', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: '00000000-0000-0000-0000-000000000001', aud: 'authenticated', email: 'check@example.test' } }) }); }
  return r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: '[]' }); });
const p = await c.newPage(); await p.goto('https://leads.test/', { waitUntil: 'load' });
const r = await p.evaluate(async () => { const a = await sbClient.auth.signInWithPassword({ email: 'check@example.test', password: 'x' }); if (a.error) return 'sign-in: ' + a.error.message; currentUser = { name: 'CHECK' }; await signOut(); return 'ok'; }).catch(e => e.message.split('\n')[0]);
await p.waitForTimeout(800); await b.close();
const ok = r === 'ok' && signed > 0 && outs.length > 0 && outs.every(x => x === 'local');
console.log((ok ? 'PASS' : 'FAIL') + '  signing out of Leads ends Leads only   [pressed: ' + r + ', scope sent: ' + (outs.join() || 'nothing') + ']'); process.exit(ok ? 0 : 1);
