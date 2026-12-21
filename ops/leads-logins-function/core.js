/* leads-logins, 21 Dec 2026: the two founders set, close and reopen Leads System logins from inside the app.
   The caller is checked against two fixed ids. Only the people below can be touched. A password is passed
   straight to Supabase Auth: it is never logged, stored or sent back. */
const FOUNDERS = { '0a16d502-15e8-4ff1-b86c-0cdbd1ed4277': 'th', '109b2c98-36d8-49d1-bcf9-a15446e167d9': 'sh' };
/* kind: founder = only by themselves; staff = by a founder; shared = never here (that account has been used by other BB systems) */
export const PEOPLE = {
  th: { name: 'Thulaib', email: 'thulaib@bb-leads.app', kind: 'founder' }, sh: { name: 'Shiara', email: 'shiara@bb-leads.app', kind: 'founder' },
  nv: { name: 'Nirvana', email: 'nirvana@bb-leads.app', kind: 'shared' },
  my: { name: 'Maiyantha', email: 'maiyantha@bb-leads.app', kind: 'staff' }, nz: { name: 'Nuwaizer', email: 'nuwaizer@bb-leads.app', kind: 'staff' },
  pv: { name: 'Pavith', email: 'pavith@bb-leads.app', kind: 'left' } };
const OPEN = ['https://businessboosterlk.github.io'];
export function make({ fetch, env }) {
  const svc = { apikey: env.SERVICE, Authorization: 'Bearer ' + env.SERVICE, 'Content-Type': 'application/json' };
  const call = async (method, path, body, extra) => { const r = await fetch(env.URL + path, { method, headers: { ...svc, ...(extra || {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => null); if (!r.ok) { const e = new Error('step failed ' + r.status); e.weak = r.status === 422 && /password/i.test(JSON.stringify(j || {})); throw e; } return j; };
  const users = async () => { const all = []; for (let p = 1; p < 20; p++) { const u = (await call('GET', '/auth/v1/admin/users?per_page=200&page=' + p)).users || []; all.push(...u); if (u.length < 200) break; } return all; };
  const closed = u => !!(u.banned_until && Date.parse(u.banned_until) > Date.now());
  return async function handle(req) {
    const from = req.headers.get('origin') || '';
    const head = { 'Access-Control-Allow-Origin': OPEN.includes(from) ? from : OPEN[0], 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
    const say = (status, body) => new Response(JSON.stringify(body), { status, headers: head });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    if (req.method !== 'POST') return say(405, { error: 'POST only' });
    try {
      const who = await fetch(env.URL + '/auth/v1/user', { headers: { apikey: env.ANON, Authorization: req.headers.get('authorization') || '' } });
      const me = who.ok ? await who.json() : null, my = me && Object.hasOwn(FOUNDERS, me.id) ? FOUNDERS[me.id] : null;
      if (!my) return say(403, { error: 'Only Thulaib and Shiara can manage logins.' });
      const b = await req.json().catch(() => ({})), all = await users(), find = p => all.find(u => (u.email || '').toLowerCase() === p.email);
      const row = c => { const p = PEOPLE[c], u = find(p); return { code: c, name: p.name, state: !u ? 'none' : closed(u) ? 'closed' : 'open', last: u ? u.last_sign_in_at || null : null,
        can_set: p.kind === 'staff' || c === my, can_close: !!u && (p.kind === 'staff' || p.kind === 'left'), shared: p.kind === 'shared', six: p.kind === 'staff' }; };
      if (b.action === 'list') return say(200, { people: Object.keys(PEOPLE).map(row) });
      const p = typeof b.code === 'string' && Object.hasOwn(PEOPLE, b.code) ? PEOPLE[b.code] : null; if (!p) return say(400, { error: 'Which person?' });
      let u = find(p);
      if (b.action === 'set') {
        if (!row(b.code).can_set) return say(403, { error: p.name + "'s password cannot be changed here." });
        const pw = b.password, six = p.kind === 'staff' && /^\d{6}$/.test(pw); /* 6 digits: staff only, Thulaib 21 Dec 2026 */
        if (typeof pw !== 'string' || pw !== pw.trim() || (pw.length < 12 && !six)) return say(400, { error: p.kind === 'staff' ? 'Use 6 digits, or at least 12 characters with no space at either end.' : 'Use at least 12 characters, with no space at either end.' });
        if (new TextEncoder().encode(pw).length > 72) return say(400, { error: 'That password is too long.' });
        if (u && closed(u)) return say(409, { error: 'This login is closed. Reopen it first.' });
        if (u) await call('PUT', '/auth/v1/admin/users/' + u.id, { password: pw });
        else u = await call('POST', '/auth/v1/admin/users', { email: p.email, password: pw, email_confirm: true });
        /* own leads only. An existing row is never changed, so a role cannot be raised or lowered from here */
        if (p.kind === 'staff') await call('POST', '/rest/v1/profiles?on_conflict=id', { id: u.id, code: b.code, role: 'Staff', name: p.name }, { Prefer: 'resolution=ignore-duplicates,return=representation' });
        return say(200, { ok: true });
      }
      if (b.action === 'close' || b.action === 'reopen') {
        if (!row(b.code).can_close) return say(403, { error: p.name + "'s login cannot be closed here." });
        await call('PUT', '/auth/v1/admin/users/' + u.id, { ban_duration: b.action === 'close' ? '876000h' : 'none' }); return say(200, { ok: true });
      }
      return say(400, { error: 'Unknown action' });
    } catch (e) { return say(e && e.weak ? 400 : 500, { error: e && e.weak ? 'Supabase refused that password as too weak. Build a new one.' : 'That did not save. Try again.' }); }
  };
}
