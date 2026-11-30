// Emails the admin when a club/business registers. The app calls this right after
// registering, with the new owner's login. Needs the RESEND_API_KEY secret and an
// admin_email row in public.app_settings (or at least one profile with is_admin = true).
// Uses the server key: the approval token must never be sent back to the app.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function key(kind: 'PUBLISHABLE' | 'SECRET', legacy: string) {
  try {
    const k = JSON.parse(Deno.env.get(`SUPABASE_${kind}_KEYS`) ?? '{}').default;
    if (k) return k as string;
  } catch { /* fall back to the legacy key */ }
  return Deno.env.get(legacy)!;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  const auth = req.headers.get('Authorization');
  if (!auth) return json({ error: 'Not signed in' }, 401);
  const { org_id } = await req.json().catch(() => ({}));
  if (!org_id) return json({ error: 'org_id is required' }, 400);

  const url = Deno.env.get('SUPABASE_URL')!;
  const server = createClient(url, key('SECRET', 'SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

  // Who is calling? Only the account that registered the organization can trigger its email.
  const { data: who, error: authError } = await server.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
  if (authError || !who.user) return json({ error: 'Not signed in' }, 401);
  const { data: org } = await server.from('organizations')
    .select('id, name, type, category, description, email, website, owner_id, status')
    .eq('id', org_id).maybeSingle();
  if (!org || org.owner_id !== who.user.id || org.status !== 'pending') {
    return json({ sent: false, reason: 'Not pending, or not your organization.' });
  }
  // The token stays on the server: it only ever goes into the admin's email.
  const { data: approval } = await server.from('org_approvals').select('token, notified_at').eq('org_id', org.id).maybeSingle();
  if (!approval) return json({ sent: false, reason: 'No approval link for this registration.' });
  if (approval.notified_at) return json({ sent: false, reason: 'Already sent.' });

  const setting = await server.from('app_settings').select('value').eq('key', 'admin_email').maybeSingle();
  let to: string[] = setting.data?.value ? [setting.data.value] : [];
  if (!to.length) {
    const admins = await server.from('profiles').select('email').eq('is_admin', true).neq('email', '');
    to = (admins.data ?? []).map((a) => a.email);
  }
  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (!to.length || !resendKey) {
    return json({ sent: false, reason: 'Email is not set up yet. Approve it in the app (You > Review queue).' });
  }

  const approve = `${url}/functions/v1/review-org?org=${org.id}&token=${approval.token}`;
  const row = (label: string, value: string) =>
    value ? `<tr><td style="color:#6B6F7A;padding:2px 12px 2px 0">${label}</td><td>${esc(value)}</td></tr>` : '';
  const html = `
    <div style="font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1D1D20;max-width:520px">
      <h2 style="margin:0 0 8px">New ${esc(org.type)} registration on Grounded</h2>
      <table style="font-size:14px;margin:12px 0">
        ${row('Name', org.name)}${row('Type', org.type)}${row('Category', org.category)}
        ${row('Contact', org.email)}${row('Website', org.website)}${row('About', org.description)}
      </table>
      <p><a href="${approve}" style="display:inline-block;background:#2B2B2E;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:700">Approve ${esc(org.name)}</a></p>
      <p style="font-size:12px;color:#6B6F7A">To reject it instead, open Grounded &gt; You &gt; Review queue. The link works once.</p>
    </div>`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: Deno.env.get('RESEND_FROM') ?? 'Grounded <onboarding@resend.dev>',
      to,
      subject: `Approve ${org.name}? New ${org.type} on Grounded`,
      html,
    }),
  });
  if (!res.ok) return json({ sent: false, reason: `Email provider error ${res.status}: ${await res.text()}` }, 502);
  await server.from('org_approvals').update({ notified_at: new Date().toISOString() }).eq('org_id', org.id);
  return json({ sent: true });
});
