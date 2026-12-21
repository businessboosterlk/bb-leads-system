// deno-lint-ignore-file
import { make } from './core.js';
const e = (k: string) => Deno.env.get(k) ?? '';
Deno.serve(make({ fetch, env: { URL: e('SUPABASE_URL'), SERVICE: e('SUPABASE_SERVICE_ROLE_KEY'), ANON: e('SUPABASE_ANON_KEY') } }));
