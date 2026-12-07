/**
 * End-to-end simulation of Hivemind's server over three days, against the
 * in-memory fake in fake-server.ts. Runs the real Hono routes (api, mod menu,
 * scheduler) and store logic. Build and run with `npm run test:sim`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api } from '../../src/server/routes/api';
import { menu } from '../../src/server/routes/menu';
import { scheduler } from '../../src/server/routes/scheduler';
import { forms } from '../../src/server/routes/forms';
import { triggers } from '../../src/server/routes/triggers';
import { closeTimeFor } from '../../src/server/core/store';
import { fake, redis } from './fake-server';
import type { StateResponse } from '../../src/shared/api';

type Json = Record<string, unknown>;

const req = async (app: { request: typeof api.request }, path: string, body?: unknown) => {
  const res = await app.request(
    path,
    body === undefined
      ? {}
      : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
  );
  return { status: res.status, json: (await res.json()) as Json };
};

const as = (user: string | null, postId: string) => {
  fake.asUser(user);
  fake.onPost(postId);
};
const state = async (user: string | null, postId: string) => {
  as(user, postId);
  const r = await req(api, '/state');
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json as unknown as StateResponse;
};
const play = async (user: string, postId: string, answers: string[]) => {
  as(user, postId);
  return req(api, '/answer', { answers });
};
const lastPost = () => fake.posts.at(-1)!.id;

test('a day closes at the next 00:00 UTC, or the one after if opened in the last hour', () => {
  const at = (iso: string) => new Date(iso).getTime();
  assert.equal(closeTimeFor(at('2026-12-07T18:00:00Z')), at('2026-12-08T00:00:00Z'));
  assert.equal(closeTimeFor(at('2026-12-07T22:59:00Z')), at('2026-12-08T00:00:00Z'));
  assert.equal(closeTimeFor(at('2026-12-07T23:30:00Z')), at('2026-12-09T00:00:00Z'));
});

test('three days of Hivemind', async (t) => {
  fake.reset();
  let day1 = '';

  await t.test('install trigger creates day 1; start is idempotent', async () => {
    const r = await req(triggers, '/on-app-install', { type: 'AppInstall' });
    assert.equal(r.status, 200);
    assert.equal(fake.posts.length, 1);
    day1 = lastPost();
    assert.equal(fake.posts[0]!.title, 'Hivemind #1: Name something you find in a fridge');
    const again = await req(menu, '/start', {});
    assert.equal(fake.posts.length, 1, 'start must not create a second post');
    assert.match(String(again.json['navigateTo']), new RegExp(day1.replace('t3_', '')));
  });

  await t.test('splash state before anyone plays', async () => {
    const s = await state(null, day1);
    assert.equal(s.day.num, 1);
    assert.equal(s.day.status, 'open');
    assert.equal(s.players, 0);
    assert.equal(s.hasSample, true);
    assert.equal(s.me.username, null);
    assert.equal(s.isToday, true);
  });

  await t.test('logged-out players cannot answer', async () => {
    as(null, day1);
    const r = await req(api, '/answer', { answers: ['milk', 'eggs', 'butter'] });
    assert.equal(r.status, 400);
    assert.equal(r.json['message'], 'Log in to play Hivemind.');
  });

  await t.test('rejects bad answer sets', async () => {
    const cases: [string[], RegExp][] = [
      [['milk', 'eggs'], /exactly 3/],
      [['milk', 'Eggs', 'egg'], /counts the same as/],
      [['milk', 'x', 'butter'], /at least 2 letters/],
      [['milk', 'eggs', 'a'.repeat(31)], /under 30/],
      [['milk', 'eggs', 'shit'], /friendly/],
    ];
    for (const [answers, msg] of cases) {
      const r = await play('alice', day1, answers);
      assert.equal(r.status, 400, answers.join());
      assert.match(String(r.json['message']), msg);
    }
    assert.equal((await state('alice', day1)).me.played, false);
  });

  await t.test('three players lock in; flair is set', async () => {
    assert.equal((await play('alice', day1, ['Milk', 'Eggs', 'Cheese'])).status, 200);
    assert.equal((await play('bob', day1, ['milk', 'butter', 'apples'])).status, 200);
    const c = await play('carol', day1, ['MILK!!', 'the egg', 'apple']);
    assert.equal(c.status, 200);
    const s = c.json as unknown as StateResponse;
    assert.equal(s.me.played, true);
    assert.deepEqual(s.me.answers, ['MILK!!', 'the egg', 'apple']);
    assert.equal(s.me.streak, 1);
    assert.equal(s.players, 3);
    assert.deepEqual(
      fake.flairs.map((f) => f.text),
      ['🐝 Larva · 1-day streak', '🐝 Larva · 1-day streak', '🐝 Larva · 1-day streak']
    );
  });

  await t.test('one play per user per day', async () => {
    const r = await play('alice', day1, ['juice', 'water', 'ketchup']);
    assert.equal(r.status, 400);
    assert.equal(r.json['message'], "You've already played today.");
  });

  await t.test('share posts a named comment once; falls back to the app account', async () => {
    as('alice', day1);
    assert.equal((await req(api, '/share', {})).status, 200);
    assert.deepEqual(fake.comments[0], {
      postId: day1,
      text: "u/alice's Hivemind #1: Milk, Eggs, Cheese 🧠",
      runAs: 'USER',
      author: 'alice',
    });
    const again = await req(api, '/share', {});
    assert.equal(again.status, 400);
    assert.equal(again.json['message'], 'Already shared.');

    fake.failUserComments = true;
    as('bob', day1);
    const b = await req(api, '/share', {});
    assert.equal(b.status, 200);
    assert.equal((b.json as unknown as StateResponse).me.shared, true);
    assert.equal(fake.comments[1]!.runAs, 'APP');
    assert.equal(fake.comments[1]!.text, "u/bob's Hivemind #1: milk, butter, apples 🧠");
    fake.failUserComments = false;

    as('dave', day1);
    const d = await req(api, '/share', {});
    assert.equal(d.status, 400);
    assert.equal(d.json['message'], 'Play first, then share.');
  });

  await t.test('prompt suggestions: one per day, mods approve into the queue', async () => {
    as('alice', day1);
    assert.equal((await req(api, '/suggest', { text: 'short' })).status, 400);
    assert.equal((await req(api, '/suggest', { text: 'Name a snack you eat at midnight' })).status, 200);
    const twice = await req(api, '/suggest', { text: 'Name a sport that is fun to watch' });
    assert.equal(twice.json['message'], 'One suggestion per day. Thanks!');

    const review = await req(menu, '/review-prompts', {});
    const form = review.json['showForm'] as Json;
    assert.equal((form['form'] as Json)['title'], 'Suggested by u/alice');
    const ok = await req(forms, '/review-submit', {
      prompt: 'Name a snack people eat at midnight',
      decision: ['approve'],
    });
    assert.match(String((ok.json['showToast'] as Json)['text']), /Queued/);
    const empty = await req(menu, '/review-prompts', {});
    assert.equal(empty.json['showToast'], 'No suggested prompts waiting.');
  });

  let day2 = '';
  await t.test('mod rollover closes day 1 and opens day 2 (the queued prompt)', async () => {
    fake.asUser('mod');
    const r = await req(menu, '/force-rollover', {});
    assert.equal(r.status, 200, JSON.stringify(r.json));
    day2 = lastPost();
    assert.equal(fake.posts.length, 2);
    assert.equal(fake.posts[1]!.title, 'Hivemind #2: Name a snack people eat at midnight');

    // Cron firing right after the mod must not open a third day.
    const cron = await req(scheduler, '/daily-rollover', { name: 'daily-rollover' });
    assert.equal(cron.status, 200);
    assert.equal(fake.posts.length, 2, 'lock must stop a double rollover');
  });

  await t.test('day 1 reveal: board, scores and Top X% (checked by hand)', async () => {
    // 12 sample players + 3 real = 15. Counts: milk 10+3=13, egg 8+2=10,
    // butter 6+1=7, cheese 4+1=5, leftovers 3, ketchup 2, water 2, apple 2,
    // juice 1 (hidden: under 2).
    const a = await state('alice', day1);
    assert.equal(a.day.status, 'closed');
    assert.equal(a.isToday, false);
    assert.ok(a.todayUrl?.endsWith(day2.replace('t3_', '')));
    assert.deepEqual(
      a.results!.map((r) => [r.answer, r.count, r.pct]),
      [
        ['milk', 13, 87],
        ['eggs', 10, 67],
        ['butter', 7, 47],
        ['cheese', 5, 33],
        ['leftovers', 3, 20],
        ['water', 2, 13],
        ['ketchup', 2, 13],
        ['apples', 2, 13],
      ]
    );
    // milk 87 + 10 top bonus, eggs 67, cheese 33.
    assert.deepEqual(a.mine, { score: 197, perAnswer: [97, 67, 33], topPct: 34, players: 3 });
    assert.deepEqual(
      a.results!.map((r) => r.myIndex),
      [0, 1, null, 2, null, null, null, null]
    );
    const b = await state('bob', day1);
    assert.deepEqual(b.mine, { score: 157, perAnswer: [97, 47, 13], topPct: 100, players: 3 });
    const c = await state('carol', day1);
    assert.deepEqual(c.mine, { score: 177, perAnswer: [97, 67, 13], topPct: 67, players: 3 });
    const d = await state('dave', day1);
    assert.equal(d.mine, null);
    assert.equal(d.me.played, false);
  });

  await t.test('closed days reject answers', async () => {
    const r = await play('dave', day1, ['milk', 'eggs', 'butter']);
    assert.equal(r.status, 400);
    assert.match(String(r.json['message']), /closed/);
  });

  await t.test('day 2: queued prompt has no samples and credits its author', async () => {
    const s = await state('alice', day2);
    assert.equal(s.hasSample, false);
    assert.equal(s.day.author, 'alice');
    assert.equal(s.me.streak, 1, 'streak carries over until a day is missed');
    assert.equal((await play('alice', day2, ['chips', 'ice cream', 'cookies'])).status, 200);
    assert.equal((await play('carol', day2, ['chips', 'cereal', 'cookie'])).status, 200);
    assert.equal((await state('alice', day2)).me.streak, 2);
    assert.equal(fake.flairs.at(-2)!.text, '🐝 Larva · 2-day streak');
  });

  let day3 = '';
  await t.test('scheduler rollover opens day 3 with the starter bank', async () => {
    // Midnight arrives for day 2.
    await redis.hSet('day:2', { closesAt: String(Date.now() - 1000) });
    await req(scheduler, '/daily-rollover', { name: 'daily-rollover' });
    day3 = lastPost();
    assert.equal(fake.posts.length, 3);
    assert.equal(fake.posts[2]!.title, 'Hivemind #3: Name something people lose all the time');
    const s = await state('carol', day2);
    // chips and cookie tie for #1 (2/2 = 100, both +10); cereal 1 player = 0.
    assert.deepEqual(s.mine, { score: 220, perAnswer: [110, 0, 110], topPct: 50, players: 2 });
    // alice tied carol at 220, so they share the top rank.
    assert.equal((await state('alice', day2)).mine!.topPct, 50);
  });

  await t.test('streaks grow, reset after a missed day, and unlock Drone at 3', async () => {
    assert.equal((await state('bob', day3)).me.streak, 0, 'bob missed day 2');
    const a = await play('alice', day3, ['car keys', 'cellphone', 'TV remote']);
    const as3 = a.json as unknown as StateResponse;
    assert.equal(as3.me.streak, 3);
    assert.equal(as3.me.flair, 'Drone');
    assert.equal(fake.flairs.at(-1)!.text, '🐝 Drone · 3-day streak');
    const b = await play('bob', day3, ['keys', 'phone', 'socks']);
    assert.equal((b.json as unknown as StateResponse).me.streak, 1);
    as('alice', day3);
    await req(api, '/share', {});
    assert.equal(
      fake.comments.at(-1)!.text,
      "u/alice's Hivemind #3: car keys, cellphone, TV remote 🧠 (3-day streak)"
    );
  });

  await t.test('old posts still load and point to today', async () => {
    const s = await state('bob', day1);
    assert.equal(s.isToday, false);
    assert.ok(s.todayUrl?.endsWith(day3.replace('t3_', '')));
  });
});
