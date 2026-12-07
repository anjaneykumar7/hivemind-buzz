import { context, reddit, redis } from '@devvit/web/server';
import { answerKey, checkAnswers, isBlocked } from '../../shared/normalize';
import type {
  MeState,
  MyResult,
  ResultRow,
  StateResponse,
} from '../../shared/api';
import { PROMPT_BANK, SAMPLE_CURVE, SAMPLE_PLAYERS, type PromptDef } from './prompts';

/** Answers given by fewer players than this never appear or score. */
export const MIN_COUNT = 2;
const TOP_BONUS = 10;
const TOP_N = 8;

export const K = {
  meta: 'meta',
  day: (n: number) => `day:${n}`,
  counts: (n: number) => `day:${n}:counts`,
  display: (n: number) => `day:${n}:display`,
  players: (n: number) => `day:${n}:players`,
  scores: (n: number) => `day:${n}:scores`,
  topPct: (n: number) => `day:${n}:toppct`,
  user: (id: string) => `user:${id}`,
  post: (postId: string) => `post:${postId}`,
  queue: 'prompts:queue',
  pending: 'prompts:pending',
  lbStreak: 'lb:streak',
  lock: (n: number) => `lock:rollover:${n}`,
  suggestLimit: (id: string, n: number) => `suggest:${id}:${n}`,
};

type PlayerEntry = {
  raw: string[];
  keys: string[];
  username: string;
  shared?: boolean;
};

type QueuedPrompt = { prompt: string; author: string | null };

const FLAIRS: [number, string][] = [
  [30, 'Queen'],
  [14, 'Forager'],
  [7, 'Worker'],
  [3, 'Drone'],
];
export const flairFor = (streak: number): string =>
  (FLAIRS.find(([min]) => streak >= min) ?? [0, 'Larva'])[1];

const DAY_MS = 24 * 3600_000;
/** A day opened closer than this to midnight runs until the following midnight. */
const MIN_DAY_MS = 3600_000;
/** The midnight cron may fire a little early or late. */
const CRON_SLACK_MS = 5 * 60_000;

const nextUtcMidnight = (from: number): number => {
  const d = new Date(from);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
};

export const closeTimeFor = (openedAt: number): number => {
  const m = nextUtcMidnight(openedAt);
  return m - openedAt < MIN_DAY_MS ? m + DAY_MS : m;
};

const int = (v: string | undefined | null, fallback = 0): number => {
  const n = v == null ? NaN : parseInt(v, 10);
  return Number.isFinite(n) ? n : fallback;
};

const parseJson = <T>(v: string | undefined | null, fallback: T): T => {
  if (!v) return fallback;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fallback;
  }
};

export const currentDay = async (): Promise<number> =>
  int(await redis.hGet(K.meta, 'current'));

export const postUrl = (postId: string): string =>
  `https://www.reddit.com/r/${context.subredditName}/comments/${postId.replace(/^t3_/, '')}`;

/** Which day a post shows: postData first, then the post index in Redis. */
export const dayForPost = async (postId: string | undefined): Promise<number> => {
  const fromData = context.postData?.['day'];
  if (typeof fromData === 'number') return fromData;
  if (postId) {
    const n = int(await redis.get(K.post(postId)));
    if (n) return n;
  }
  return currentDay();
};

/** Next prompt: mod-approved queue first, then the starter bank in order. */
const nextPrompt = async (): Promise<{ def: PromptDef; author: string | null }> => {
  const head = await redis.zRange(K.queue, 0, 0, { by: 'rank' });
  const first = head[0];
  if (first) {
    await redis.zRem(K.queue, [first.member]);
    const q = parseJson<QueuedPrompt | null>(first.member, null);
    if (q) return { def: { prompt: q.prompt, sample: [] }, author: q.author };
  }
  const i = (await redis.hIncrBy(K.meta, 'bankIndex', 1)) - 1;
  const def = PROMPT_BANK[i % PROMPT_BANK.length] ?? PROMPT_BANK[0]!;
  return { def, author: null };
};

/** Create day n with its post. Safe to call twice. */
export const openDay = async (n: number): Promise<string> => {
  const existing = await redis.hGet(K.day(n), 'postId');
  if (existing) return existing;

  const { def, author } = await nextPrompt();
  const aliases = def.aliases ?? {};
  const now = Date.now();
  const hasSample = def.sample.length > 0;

  await redis.hSet(K.day(n), {
    num: String(n),
    prompt: def.prompt,
    aliases: JSON.stringify(aliases),
    author: author ?? '',
    status: 'open',
    openedAt: String(now),
    closesAt: String(closeTimeFor(now)),
    samplePlayers: String(hasSample ? SAMPLE_PLAYERS : 0),
  });

  for (let i = 0; i < def.sample.length; i++) {
    const raw = def.sample[i] ?? '';
    const key = answerKey(raw, aliases);
    await redis.zIncrBy(K.counts(n), key, SAMPLE_CURVE[i] ?? 1);
    await redis.hSetNX(K.display(n), key, raw);
  }

  const post = await reddit.submitCustomPost({
    subredditName: context.subredditName,
    title: `Hivemind #${n}: ${def.prompt}`,
    postData: { day: n, prompt: def.prompt },
    textFallback: {
      text: `Today's Hivemind prompt: ${def.prompt}. Give 3 answers and match the hive. Play on the new Reddit app or reddit.com.`,
    },
  });

  await redis.hSet(K.day(n), { postId: post.id });
  await redis.set(K.post(post.id), String(n));
  await redis.hSet(K.meta, { current: String(n) });
  return post.id;
};

/** Score one player's answers against final counts. */
const scoreAnswers = (
  keys: string[],
  counts: Map<string, number>,
  totalPlayers: number,
  topCount: number
): { score: number; perAnswer: number[] } => {
  const perAnswer = keys.map((k) => {
    const c = counts.get(k) ?? 0;
    if (c < MIN_COUNT || totalPlayers === 0) return 0;
    // Every answer tied for #1 gets the bonus.
    return Math.round((c / totalPlayers) * 100) + (c === topCount ? TOP_BONUS : 0);
  });
  return { score: perAnswer.reduce((a, b) => a + b, 0), perAnswer };
};

const loadCounts = async (n: number) => {
  const rows = await redis.zRange(K.counts(n), 0, -1, { by: 'rank', reverse: true });
  const counts = new Map(rows.map((r) => [r.member, r.score]));
  return { rows, counts, topCount: rows[0]?.score ?? 0 };
};

const totalPlayers = async (n: number): Promise<number> => {
  const [real, sample] = await Promise.all([
    redis.hLen(K.players(n)),
    redis.hGet(K.day(n), 'samplePlayers'),
  ]);
  return real + int(sample);
};

/** Close day n: write every player's score. Idempotent. */
export const closeDay = async (n: number): Promise<void> => {
  const status = await redis.hGet(K.day(n), 'status');
  if (status !== 'open') return;

  const [{ counts, topCount }, total, players] = await Promise.all([
    loadCounts(n),
    totalPlayers(n),
    redis.hGetAll(K.players(n)),
  ]);

  const scores: [string, number][] = [];
  for (const [userId, json] of Object.entries(players)) {
    const entry = parseJson<PlayerEntry | null>(json, null);
    if (!entry) continue;
    const { score } = scoreAnswers(entry.keys, counts, total, topCount);
    scores.push([userId, score]);
    await redis.zAdd(K.scores(n), { member: userId, score });
    await redis.hIncrBy(K.user(userId), 'total', score);
  }

  // "Top X%": players who beat you, plus you, over everyone. Ties share a rank.
  const sorted = scores.map(([, s]) => s).sort((a, b) => b - a);
  const topPct: Record<string, string> = {};
  for (const [userId, score] of scores) {
    const higher = sorted.findIndex((s) => s <= score);
    topPct[userId] = String(Math.max(1, Math.ceil(((higher + 1) / sorted.length) * 100)));
  }
  if (scores.length) await redis.hSet(K.topPct(n), topPct);
  await redis.hSet(K.day(n), { status: 'closed' });
};

/** Close today and open tomorrow. Returns the new post id. */
export const rollover = async (): Promise<string> => {
  const cur = await currentDay();
  if (!cur) return openDay(1);

  // Only one rollover per day, even if the cron and a mod fire together.
  const got = await redis.set(K.lock(cur), '1', {
    nx: true,
    expiration: new Date(Date.now() + 120_000),
  });
  if (!got) {
    const id = await redis.hGet(K.day(cur + 1), 'postId');
    if (id) return id;
    throw new Error('Rollover already running');
  }
  await closeDay(cur);
  return openDay(cur + 1);
};

/**
 * The midnight cron: roll over only if today is due. Without this check, a
 * mod who rolls over at 23:50 UTC would see the new day closed 10 minutes
 * later. Returns the new post id, or null when today isn't due yet.
 */
export const scheduledRollover = async (now = Date.now()): Promise<string | null> => {
  const cur = await currentDay();
  if (cur) {
    const closesAt = int(await redis.hGet(K.day(cur), 'closesAt'));
    if (closesAt && now < closesAt - CRON_SLACK_MS) return null;
  }
  return rollover();
};

export const ensureStarted = async (): Promise<string> => {
  const cur = await currentDay();
  return openDay(cur || 1);
};

const emptyMe = (username: string | null): MeState => ({
  username,
  played: false,
  answers: [],
  shared: false,
  streak: 0,
  best: 0,
  total: 0,
  flair: flairFor(0),
});

export const buildState = async (
  n: number,
  userId: string | undefined,
  username: string | null
): Promise<StateResponse> => {
  const [day, cur] = await Promise.all([redis.hGetAll(K.day(n)), currentDay()]);
  if (!day['prompt']) throw new Error(`Day ${n} not found`);
  const status = day['status'] === 'closed' ? 'closed' : 'open';
  const total = await totalPlayers(n);
  const samplePlayers = int(day['samplePlayers']);

  let me = emptyMe(username);
  let entry: PlayerEntry | null = null;
  if (userId) {
    const [u, e] = await Promise.all([
      redis.hGetAll(K.user(userId)),
      redis.hGet(K.players(n), userId),
    ]);
    entry = parseJson<PlayerEntry | null>(e, null);
    const last = int(u['lastDay']);
    const streak = last >= cur - 1 ? int(u['streak']) : 0;
    me = {
      username,
      played: !!entry,
      answers: entry?.raw ?? [],
      shared: !!entry?.shared,
      streak,
      best: int(u['best']),
      total: int(u['total']),
      flair: flairFor(streak),
    };
  }

  let results: ResultRow[] | null = null;
  let mine: MyResult | null = null;
  if (status === 'closed') {
    const { rows, counts, topCount } = await loadCounts(n);
    const shown = rows.filter((r) => r.score >= MIN_COUNT).slice(0, TOP_N);
    const names = shown.length
      ? await redis.hMGet(K.display(n), shown.map((r) => r.member))
      : [];
    results = shown.map((r, i) => {
      const idx = entry ? entry.keys.indexOf(r.member) : -1;
      return {
        answer: names[i] ?? r.member,
        count: r.score,
        pct: Math.round((r.score / Math.max(1, total)) * 100),
        myIndex: idx >= 0 ? idx : null,
      };
    });
    if (entry && userId) {
      const { score, perAnswer } = scoreAnswers(entry.keys, counts, total, topCount);
      const [pct, size] = await Promise.all([
        redis.hGet(K.topPct(n), userId),
        redis.zCard(K.scores(n)),
      ]);
      mine = { score, perAnswer, topPct: int(pct, 100), players: size };
      me.answers = entry.raw;
    }
  }

  const todayPost = await redis.hGet(K.day(cur), 'postId');
  return {
    type: 'state',
    day: {
      num: n,
      prompt: day['prompt'],
      author: day['author'] || null,
      status,
      closesAt: int(day['closesAt']),
    },
    players: total - samplePlayers,
    hasSample: samplePlayers > 0,
    me,
    results,
    mine,
    isToday: n === cur,
    todayUrl: todayPost ? postUrl(todayPost) : null,
  };
};

export class GameError extends Error {}

export const submitAnswers = async (
  n: number,
  userId: string,
  username: string,
  raws: string[]
): Promise<void> => {
  const day = await redis.hGetAll(K.day(n));
  if (day['status'] !== 'open' || n !== (await currentDay())) {
    throw new GameError("This day is closed. Today's prompt is in a new post.");
  }
  const aliases = parseJson<Record<string, string>>(day['aliases'], {});
  const problem = checkAnswers(raws, aliases);
  if (problem) throw new GameError(problem.message);

  const raw = raws.map((r) => r.trim());
  const keys = raw.map((r) => answerKey(r, aliases));
  const entry: PlayerEntry = { raw, keys, username };

  // hSetNX makes "one play per day" atomic.
  const added = await redis.hSetNX(K.players(n), userId, JSON.stringify(entry));
  if (!added) throw new GameError("You've already played today.");

  for (let i = 0; i < keys.length; i++) {
    await redis.zIncrBy(K.counts(n), keys[i]!, 1);
    await redis.hSetNX(K.display(n), keys[i]!, raw[i]!);
  }

  const u = await redis.hGetAll(K.user(userId));
  const last = int(u['lastDay']);
  const prev = int(u['streak']);
  const streak = last === n - 1 ? prev + 1 : last === n ? prev : 1;
  const best = Math.max(int(u['best']), streak);
  await redis.hSet(K.user(userId), {
    username,
    streak: String(streak),
    best: String(best),
    lastDay: String(n),
  });
  await redis.zAdd(K.lbStreak, { member: username, score: best });

  try {
    await reddit.setUserFlair({
      subredditName: context.subredditName,
      username,
      text: `🐝 ${flairFor(streak)} · ${streak}-day streak`,
      backgroundColor: '#ffc22e',
      textColor: 'dark',
    });
  } catch (err) {
    console.error('setUserFlair failed', err);
  }
};

export const shareAnswers = async (
  n: number,
  userId: string,
  username: string
): Promise<void> => {
  const json = await redis.hGet(K.players(n), userId);
  const entry = parseJson<PlayerEntry | null>(json, null);
  if (!entry) throw new GameError('Play first, then share.');
  if (entry.shared) throw new GameError('Already shared.');
  const postId = await redis.hGet(K.day(n), 'postId');
  if (!postId?.startsWith('t3_')) throw new GameError('Post not found.');
  const u = await redis.hGetAll(K.user(userId));
  const streak = int(u['streak']);
  // Named, not "My ...": until Reddit approves the app, runAs USER posts from
  // the app account for everyone except the app owner.
  const text = `u/${username}'s Hivemind #${n}: ${entry.raw.join(', ')} 🧠${streak > 1 ? ` (${streak}-day streak)` : ''}`;
  const id = postId as `t3_${string}`;
  try {
    await reddit.submitComment({ id, text, runAs: 'USER' });
  } catch (err) {
    console.error('submitComment as USER failed, posting as APP', err);
    await reddit.submitComment({ id, text, runAs: 'APP' });
  }
  entry.shared = true;
  await redis.hSet(K.players(n), { [userId]: JSON.stringify(entry) });
};

export const suggestPrompt = async (
  n: number,
  userId: string,
  username: string,
  text: string
): Promise<void> => {
  const t = text.trim().replace(/\s+/g, ' ');
  if (t.length < 8 || t.length > 100) {
    throw new GameError('Prompts should be 8 to 100 characters.');
  }
  if (isBlocked(t)) {
    throw new GameError("Let's keep the hive friendly.");
  }
  const ok = await redis.set(K.suggestLimit(userId, n), '1', {
    nx: true,
    expiration: new Date(Date.now() + 36 * 3600_000),
  });
  if (!ok) throw new GameError('One suggestion per day. Thanks!');
  await redis.zAdd(K.pending, {
    member: JSON.stringify({ prompt: t, author: username }),
    score: Date.now(),
  });
};

export const oldestPending = async (): Promise<{ member: string; q: QueuedPrompt } | null> => {
  const head = await redis.zRange(K.pending, 0, 0, { by: 'rank' });
  const first = head[0];
  if (!first) return null;
  const q = parseJson<QueuedPrompt | null>(first.member, null);
  if (!q) {
    await redis.zRem(K.pending, [first.member]);
    return null;
  }
  return { member: first.member, q };
};

export const queuePrompt = async (prompt: string, author: string | null): Promise<void> => {
  await redis.zAdd(K.queue, {
    member: JSON.stringify({ prompt, author }),
    score: Date.now(),
  });
};

export const removePending = async (member: string): Promise<void> => {
  await redis.zRem(K.pending, [member]);
};

export const pendingCount = async (): Promise<number> => redis.zCard(K.pending);
