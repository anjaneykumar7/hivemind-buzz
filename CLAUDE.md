# Hivemind — Claude Code handoff

Entry for **Reddit's Game of the Day Hackathon 2026** (Devpost, Devvit Web).
**Submission deadline: Mon Dec 8, 2026, 6:00 pm PT = Tue Dec 9, 7:30 am IST.** Aim to submit the evening of Dec 8 IST.

Rules: https://redditgameofday2026.devpost.com/rules
Design doc (full spec): https://claude.ai/artifact/GiajyGAbcMUjrcETn9Nu3k
Clickable UI prototype: https://claude.ai/artifact/Bj6rDFFyyLfmwUBoC6ZARo (copy in `docs/prototype.html`)

## The game

One prompt a day ("Name something people lose all the time"). Each player gives 3 answers. At 00:00 UTC the day closes; each answer scores the % of players who gave the same normalized answer, +10 for matching #1. Answers with fewer than 2 players never show or score. The reveal shows the top 8 as animated bars, the player's score and "Top X%". Streaks give user flair: Larva → Drone (3) → Worker (7) → Forager (14) → Queen (30). Players can share answers as a comment and suggest prompts; mods approve them.

Judging: pass/fail on theme + required APIs, then equally weighted **Delightful UX, Polish, Reddity, Daily Content**.

## Stack and commands

Devvit Web (from reddit/devvit-template-react, devvit 0.15.x): React 19 client, Hono server, Redis, Vite, Tailwind 4 import (styles are plain CSS in `src/client/index.css`). Node 24+.

```bash
npm install
npm run login        # devvit login (needs the user)
npm run dev          # devvit playtest
npm run test:types   # tsc --build
npm run lint
npm run test:unit    # node --test, src/**/*.test.ts
npm run build
npm run deploy       # type-check + lint + upload
```

See `README.md` for file layout and the Redis key table. `AGENTS.md` is the template's guidance for Devvit Web (client fetches `/api/*`, server endpoints under `/internal/*` for menu/forms/triggers/scheduler).

## Key design decisions

- **Days are numbered (`day:{n}`), not dated.** The mod menu "close today and open the next day" and the 00:00 UTC scheduler call the same `rollover()`, so streaks work during fast testing.
- `rollover()` is idempotent: `closeDay` checks status, `openDay` returns the existing post, and a Redis `set nx` lock stops the cron and a mod from double-running it.
- One play per user per day is enforced atomically with `hSetNX` on `day:{n}:players`.
- Answer normalization lives in `src/shared/normalize.ts` and is used by both client (instant duplicate warnings) and server (counting). Per-prompt aliases live with prompts in `src/server/core/prompts.ts`.
- Starter prompts carry 8 sample answers (counted as 12 sample players) so a fresh subreddit's first reveal isn't empty. The reveal labels boards that include samples. Queued/mod prompts have no samples.
- Which day a post shows: `context.postData.day`, falling back to `post:{postId}` in Redis.

## Status (as of Dec 7)

Done and verified in the cloud sandbox:
- tsc, eslint, unit tests (5) and `vite build` all pass.
- Server logic simulated over 4 days against an in-memory Redis/Reddit fake: answering, duplicate and short-answer rejection, replay rejection, share comment, suggestions, rollover, scores (checked by hand), Top X%, streak growth and reset after a missed day, flair calls, idempotent start.

**Not yet run on real Reddit.** Next steps, in order:

1. `npm install && npm run login && npm run dev` in a private test subreddit. Run the mod menu "Hivemind: start or open today".
2. Play from two accounts, run "close today and open the next day", check the reveal on the old post.
3. Verify the two riskiest calls:
   - `reddit.submitComment({ runAs: 'USER' })` in `shareAnswers` (store.ts). If it fails, switch to `runAs: 'APP'` and prefix the text with `u/{username}`.
   - `reddit.setUserFlair` needs the app to have flair/mod permission in the subreddit.
4. Polish pass on a real phone: splash in the feed (inline, tall), answer keyboard behavior, reveal bars, dark mode.
5. Submission (Dec 8): app listing link `developers.reddit.com/apps/hivemind-buzz` (`hivemind-daily` and `hivemind-daily-game` were taken), public demo subreddit with today's and yesterday's posts pinned, `devvit-dev-bot` installed, video under 1 minute, public repo, Devpost form, developer feedback survey (separate $200 Feedback Award).

## Ideas if time remains

- Realtime live player count on the splash (`@devvit/web` realtime).
- Today's top-10 and all-time streak leaderboard screen (`lb:streak` is already written).
- Hide sample answers after 50 real players.
- Subreddit-vs-subreddit prompt mode.
