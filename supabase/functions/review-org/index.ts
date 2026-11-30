// The "Approve" link in the admin email points here. No login: the database checks
// the secret token, and the link only works while the registration is pending.
// Supabase shows Edge Function pages as plain text, so this replies with plain text.
import { createClient } from 'npm:@supabase/supabase-js@2';

function publishableKey() {
  try {
    const k = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default;
    if (k) return k as string;
  } catch { /* fall back to the legacy key */ }
  return Deno.env.get('SUPABASE_ANON_KEY')!;
}
const text = (body: string, status = 200) =>
  new Response(`Grounded\n\n${body}\n`, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

Deno.serve(async (req) => {
  const q = new URL(req.url).searchParams;
  const org = q.get('org');
  const token = q.get('token');
  const action = q.get('action') ?? 'approve';
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!org || !token || !uuid.test(org) || !uuid.test(token)) return text('This link is not valid.', 400);

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, publishableKey(), { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc('review_org_by_token', { org, secret: token, action });
  if (error) return text(`Something went wrong: ${error.message}`, 500);
  return text(`${data}\n\nYou can close this page.`);
});
