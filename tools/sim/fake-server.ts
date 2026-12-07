/**
 * In-memory stand-in for `@devvit/web/server`, used only by the local
 * simulation and preview (tools/sim). Implements just the Redis, Reddit and
 * context calls the app uses, with Redis ordering rules for sorted sets.
 */

type Z = Map<string, number>;

const strings = new Map<string, { v: string; exp: number | null }>();
const hashes = new Map<string, Map<string, string>>();
const zsets = new Map<string, Z>();

const h = (key: string) => {
  let m = hashes.get(key);
  if (!m) hashes.set(key, (m = new Map()));
  return m;
};
const z = (key: string): Z => {
  let m = zsets.get(key);
  if (!m) zsets.set(key, (m = new Map()));
  return m;
};
/** Redis order: score ascending, ties by member ascending. */
const sorted = (key: string) =>
  [...z(key).entries()]
    .map(([member, score]) => ({ member, score }))
    .sort((a, b) => a.score - b.score || (a.member < b.member ? -1 : a.member > b.member ? 1 : 0));

const slice = <T>(arr: T[], start: number, stop: number): T[] => {
  const len = arr.length;
  const s = start < 0 ? Math.max(0, len + start) : start;
  const e = stop < 0 ? len + stop : Math.min(stop, len - 1);
  return e < s ? [] : arr.slice(s, e + 1);
};

export const redis = {
  async get(key: string) {
    const e = strings.get(key);
    if (!e) return undefined;
    if (e.exp !== null && e.exp <= Date.now()) {
      strings.delete(key);
      return undefined;
    }
    return e.v;
  },
  async set(key: string, v: string, opts?: { nx?: boolean; expiration?: Date }) {
    if (opts?.nx && (await redis.get(key)) !== undefined) return null;
    strings.set(key, { v, exp: opts?.expiration ? opts.expiration.getTime() : null });
    return 'OK';
  },
  async hGet(key: string, field: string) {
    return hashes.get(key)?.get(field);
  },
  async hGetAll(key: string) {
    return Object.fromEntries(hashes.get(key) ?? []);
  },
  async hSet(key: string, values: Record<string, string>) {
    const m = h(key);
    let added = 0;
    for (const [f, v] of Object.entries(values)) {
      if (!m.has(f)) added++;
      m.set(f, v);
    }
    return added;
  },
  async hSetNX(key: string, field: string, v: string) {
    const m = h(key);
    if (m.has(field)) return 0;
    m.set(field, v);
    return 1;
  },
  async hIncrBy(key: string, field: string, by: number) {
    const m = h(key);
    const n = parseInt(m.get(field) ?? '0', 10) + by;
    m.set(field, String(n));
    return n;
  },
  async hLen(key: string) {
    return hashes.get(key)?.size ?? 0;
  },
  async hMGet(key: string, fields: string[]) {
    return fields.map((f) => hashes.get(key)?.get(f) ?? null);
  },
  async zIncrBy(key: string, member: string, by: number) {
    const m = z(key);
    const n = (m.get(member) ?? 0) + by;
    m.set(member, n);
    return n;
  },
  async zAdd(key: string, ...members: { member: string; score: number }[]) {
    const m = z(key);
    for (const x of members) m.set(x.member, x.score);
    return members.length;
  },
  async zRem(key: string, members: string[]) {
    const m = z(key);
    let n = 0;
    for (const x of members) if (m.delete(x)) n++;
    return n;
  },
  async zRange(
    key: string,
    start: number,
    stop: number,
    opts?: { by?: 'rank'; reverse?: boolean }
  ) {
    const rows = sorted(key);
    if (opts?.reverse) rows.reverse();
    return slice(rows, start, stop);
  },
  async zRank(key: string, member: string) {
    const i = sorted(key).findIndex((r) => r.member === member);
    return i === -1 ? undefined : i;
  },
  async zCard(key: string) {
    return zsets.get(key)?.size ?? 0;
  },
};

export type FakePost = { id: string; title: string; postData: Record<string, unknown> };
export type FakeComment = { postId: string; text: string; runAs: 'USER' | 'APP'; author: string };
export type FakeFlair = { username: string; text: string };

export const fake = {
  posts: [] as FakePost[],
  comments: [] as FakeComment[],
  flairs: [] as FakeFlair[],
  /** Make `submitComment({ runAs: 'USER' })` throw, like an unapproved app might. */
  failUserComments: false,
  /** Act as this user (or logged out with null). */
  asUser(username: string | null) {
    context.username = username ?? undefined;
    context.userId = username ? `t2_${username}` : undefined;
  },
  /** View this post, as the client does when it opens a post. */
  onPost(postId: string | undefined) {
    context.postId = postId;
    const p = fake.posts.find((x) => x.id === postId);
    context.postData = p?.postData;
  },
  reset() {
    strings.clear();
    hashes.clear();
    zsets.clear();
    fake.posts.length = 0;
    fake.comments.length = 0;
    fake.flairs.length = 0;
    fake.failUserComments = false;
    fake.asUser(null);
    fake.onPost(undefined);
  },
};

export const context: {
  subredditName: string;
  userId: string | undefined;
  username: string | undefined;
  postId: string | undefined;
  postData: Record<string, unknown> | undefined;
} = {
  subredditName: 'hivemind_sim',
  userId: undefined,
  username: undefined,
  postId: undefined,
  postData: undefined,
};

export const reddit = {
  async submitCustomPost(opts: { title: string; postData?: Record<string, unknown> }) {
    const post = { id: `t3_sim${fake.posts.length + 1}`, title: opts.title, postData: opts.postData ?? {} };
    fake.posts.push(post);
    return post;
  },
  async submitComment(opts: { id: string; text: string; runAs?: 'USER' | 'APP' }) {
    const runAs = opts.runAs ?? 'APP';
    if (runAs === 'USER' && fake.failUserComments) throw new Error('user actions not approved');
    const author = runAs === 'USER' ? (context.username ?? '?') : 'hivemind-buzz';
    fake.comments.push({ postId: opts.id, text: opts.text, runAs, author });
    return { id: `t1_sim${fake.comments.length}` };
  },
  async setUserFlair(opts: { username: string; text: string }) {
    fake.flairs.push({ username: opts.username, text: opts.text });
  },
  async getCurrentUsername() {
    return context.username;
  },
};

export const createServer = () => {
  throw new Error('not available in the simulation');
};
export const getServerPort = () => 0;
