/**
 * Local preview of Hivemind: the real API routes and client UI against the
 * in-memory fake, so every screen can be checked without Reddit.
 *
 *   npm run preview   ->  http://localhost:5199
 *
 * Pages read ?user=<name>&post=<t3_id> to choose who is playing which day.
 */
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import path from 'node:path';
import { api } from '../../src/server/routes/api';
import { menu } from '../../src/server/routes/menu';
import { triggers } from '../../src/server/routes/triggers';
import { fake } from './fake-server';

const PORT = Number(process.env['PORT'] ?? 5199);
const clientDir = path.join(import.meta.dirname, 'client');

/** Bot answers for the starter prompts, most popular first. */
const BOT_ANSWERS: Record<number, string[]> = {
  1: ['milk', 'eggs', 'butter', 'cheese', 'leftovers', 'grapes', 'ketchup', 'yogurt', 'pickles', 'juice', 'water', 'cookies'],
  2: ['keys', 'phone', 'remote', 'socks', 'wallet', 'glasses', 'charger', 'patience', 'hair ties', 'pens'],
  3: ['traffic', 'overslept', 'alarm', 'missed the bus', 'weather', 'kids', 'coffee', 'car trouble'],
};

const app = new Hono();

const call = async (route: Hono, p: string, body: unknown = {}) =>
  route.request(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/** Which user and post an API call is for, from the calling page's URL. */
app.use('/api/*', async (c, next) => {
  const ref = new URL(c.req.header('referer') ?? 'http://x/');
  fake.asUser(ref.searchParams.get('user') || null);
  fake.onPost(ref.searchParams.get('post') ?? fake.posts.at(-1)?.id);
  await next();
});
app.route('/api', api);

const addBots = async (count: number) => {
  const postId = fake.posts.at(-1)!.id;
  const day = fake.posts.length;
  const pool = BOT_ANSWERS[day] ?? BOT_ANSWERS[1]!;
  for (let i = 0; i < count; i++) {
    // Skewed picks: earlier answers are more popular.
    const picks = new Set<string>();
    while (picks.size < 3) picks.add(pool[Math.floor(pool.length * Math.random() ** 1.7)]!);
    fake.asUser(`bee_${day}_${i}`);
    fake.onPost(postId);
    await api.request('/answer', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ answers: [...picks] }),
    });
  }
};

app.post('/__sim/reset', async (c) => {
  fake.reset();
  await call(triggers, '/on-app-install', { type: 'AppInstall' });
  return c.redirect('/', 303);
});
app.post('/__sim/bots', async (c) => {
  await addBots(Number((await c.req.parseBody())['n'] ?? 20));
  return c.redirect('/', 303);
});
app.post('/__sim/rollover', async (c) => {
  fake.asUser('mod');
  await call(menu, '/force-rollover');
  return c.redirect('/', 303);
});
app.get('/__sim/state', (c) =>
  c.json({ posts: fake.posts, comments: fake.comments, flairs: fake.flairs.slice(-10) })
);

app.get('/', (c) => {
  const user = c.req.query('user') ?? 'you';
  const rows = [...fake.posts]
    .reverse()
    .map((p) => {
      const q = `user=${encodeURIComponent(user)}&post=${p.id}`;
      return `<div class="post"><b>${p.title}</b>
        <iframe src="/splash.html?${q}" title="splash"></iframe>
        <a href="/game.html?${q}">Open game view</a></div>`;
    })
    .join('');
  return c.html(`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1">
<title>Hivemind preview</title>
<style>
 body{font:14px system-ui;margin:0;padding:16px;background:#dae0e6;color:#1a1a1b}
 @media (prefers-color-scheme:dark){body{background:#0b1416;color:#d7dadc}}
 .bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
 .post{max-width:560px;margin:0 auto 20px;display:flex;flex-direction:column;gap:6px}
 iframe{width:100%;height:512px;border:0;border-radius:16px}
</style>
<div class="bar">
 <form method=get>Playing as <input name=user value="${user}" size=10><button>Switch</button></form>
 <form method=post action="/__sim/bots"><input type=hidden name=n value=20><button>+20 bot players</button></form>
 <form method=post action="/__sim/rollover"><button>Close today, open next day</button></form>
 <form method=post action="/__sim/reset"><button>Reset</button></form>
 <a href="/__sim/state">comments &amp; flair log</a>
</div>${rows}`);
});

app.use('/*', serveStatic({ root: path.relative(process.cwd(), clientDir) }));

fake.reset();
await call(triggers, '/on-app-install', { type: 'AppInstall' });
serve({ fetch: app.fetch, port: PORT });
console.log(`Hivemind preview on http://localhost:${PORT}`);
