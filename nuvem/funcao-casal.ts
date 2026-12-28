// Função "casal" do Supabase (Edge Functions). Desligue "Verify JWT": cada rota confere o próprio acesso.
//   GET  /casal/chave   chave pública das notificações
//   POST /casal/avisar  chamada só pelo banco (cabeçalho x-casal)
//   POST /casal/local   posição enviada pelo OwnTracks (usuário e senha)
import postgres from 'npm:postgres@3.4.5';
import webpush from 'npm:web-push@3.6.7';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 2, idle_timeout: 20 });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const sha = async (t: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function chaves(): Promise<{ publicKey: string; privateKey: string }> {
  const ler = () => sql`select valor from privado.segredos where nome = 'vapid'`;
  let [r] = await ler();
  if (!r) { // primeira vez: cria o par aqui mesmo; a parte privada nunca sai do banco
    await sql`insert into privado.segredos values ('vapid', ${JSON.stringify(webpush.generateVAPIDKeys())}) on conflict do nothing`;
    [r] = await ler();
  }
  return JSON.parse(r.valor);
}

async function avisar(req: Request) {
  const [s] = await sql`select valor from privado.segredos where nome = 'interno'`;
  if (!s || (await sha(req.headers.get('x-casal') ?? '')) !== (await sha(s.valor))) return json({ erro: 'sem acesso' }, 401);
  const { para, titulo, corpo, tag, aba } = await req.json();
  const k = await chaves();
  const destinos = await sql`select endpoint, p256dh, auth from privado.inscricoes where user_id = any(${para}::uuid[])`;
  const r = await Promise.all(destinos.map(async (d) => {
    try {
      await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify({ titulo, corpo, tag, aba }),
        { vapidDetails: { subject: 'https://kellyr5.github.io/kelly-e-isabella/', ...k }, TTL: tag === 'chamada' ? 60 : 86400, urgency: 'high', timeout: 10000 });
      return 'ok';
    } catch (e) {
      const c = (e as { statusCode?: number }).statusCode;
      if (c === 404 || c === 410) await sql`delete from privado.inscricoes where endpoint = ${d.endpoint}`; // celular desinstalou
      console.error('push', c, String(e));
      return c ?? 'erro';
    }
  }));
  return json({ enviados: r });
}

async function local(req: Request) {
  let senha = '';
  try { senha = atob((req.headers.get('authorization') ?? '').replace(/^Basic /i, '')).split(':').slice(1).join(':'); } catch { /* cabeçalho inválido */ }
  const [r] = senha ? await sql`select user_id from privado.rastreio where hash = ${await sha(senha)}` : [];
  if (!r) return json({ erro: 'sem acesso' }, 401);
  const texto = await req.text();
  let p: Record<string, unknown> = {};
  try { p = JSON.parse(texto || '{}'); } catch { /* ignora */ }
  const n = (x: unknown) => typeof x === 'number' && Number.isFinite(x) ? x : null;
  const lat = n(p.lat), lon = n(p.lon), tst = n(p.tst);
  if (p._type === 'location' && lat !== null && lon !== null && tst !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
    const acc = n(p.acc), bat = n(p.batt);
    await sql`insert into privado.posicoes as x (user_id, lat, lon, acc, bateria, em)
      values (${r.user_id}, ${lat}, ${lon}, ${acc === null ? null : Math.round(acc)}, ${bat === null || bat < 0 ? null : Math.round(bat)}, to_timestamp(${tst}))
      on conflict (user_id) do update set lat = excluded.lat, lon = excluded.lon, acc = excluded.acc, bateria = excluded.bateria, em = excluded.em`;
  }
  return json([]); // o OwnTracks espera uma lista
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const rota = new URL(req.url).pathname.split('/').pop();
  try {
    if (rota === 'chave' && req.method === 'GET') return json({ chave: (await chaves()).publicKey });
    if (rota === 'avisar' && req.method === 'POST') return await avisar(req);
    if (rota === 'local' && req.method === 'POST') return await local(req);
    return json({ erro: 'não existe' }, 404);
  } catch (e) { console.error(rota, e); return json({ erro: 'falha' }, 500); }
});
