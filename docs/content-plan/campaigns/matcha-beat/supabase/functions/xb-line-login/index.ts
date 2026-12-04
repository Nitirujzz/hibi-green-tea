// Hibi Xmas Beat — LINE Login (LIFF) → game session token. Deployed as `xb-line-login` (verify_jwt=false).
// The browser sends the LIFF ID token; LINE verifies it against our Channel ID (secret LINE_CHANNEL_ID);
// then we create/find the member and return a session token. Stored: LINE user id + display name only.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const channelId = Deno.env.get('LINE_CHANNEL_ID');
  if (!channelId) return json({ error: 'ยังไม่ได้ตั้งค่า LINE' }, 503);
  let idToken = '';
  try { idToken = String((await req.json()).id_token || ''); } catch { /* bad body */ }
  if (!idToken || idToken.length > 4096) return json({ error: 'id_token' }, 400);

  const v = await fetch('https://api.line.me/oauth2/v2.1/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ id_token: idToken, client_id: channelId }),
  });
  if (!v.ok) return json({ error: 'LINE ยืนยันตัวตนไม่ผ่าน' }, 401);
  const p = await v.json();
  if (!p.sub) return json({ error: 'LINE ยืนยันตัวตนไม่ผ่าน' }, 401);

  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const r = await fetch(`${url}/rest/v1/rpc/xb_line_session`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_sub: p.sub, p_name: p.name || '' }),
  });
  if (!r.ok) return json({ error: 'server' }, 500);
  const out = await r.json();
  return json(out, out.error ? 400 : 200);
});
