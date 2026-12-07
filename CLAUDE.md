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

## Status (as of Dec 8, early IST)

- App registered as **`hivemind-buzz`** (`hivemind-daily`, `hivemind-daily-game` taken). CLI logged in as the app owner's account. Use Node 24 (`nvm use 24`).
- Test/demo subreddit: **r/hivemind_buzz_dev** (`dev.subreddit` in devvit.json). The app owner's account is a full mod there.
- Verified on real Reddit: mod menu "start or open today", answering and lock-in, `setUserFlair` (flair shows next to comments).
- `submitComment` as USER needs `permissions.reddit.asUser: ["SUBMIT_COMMENT"]` (added). Until Reddit approves the app, USER actions post from the app account except for the app owner, so the share text names the player ("u/name's Hivemind #n: ...") and falls back to `runAs: 'APP'` if USER fails.
- Fixed from the simulation: word filter blocked "grapes"; "cookie"/"cookies" didn't match; tie handling for the #1 bonus and Top X%; midnight cron closing a day a mod opened just before midnight (`scheduledRollover`).
- Checks: `npm run test:types`, `lint`, `test:unit` (8), `test:sim` (17, three days end to end) all pass. `npm run preview` = local UI on :5199 with bots.
- reddit.com is blocked in Claude's browsers: Reddit UI steps are the user's.
- Submission kit (Devpost text, testing steps, video script): `docs/submission.md`. `devvit publish` is NOT required by the rules; the listing link exists after upload.

r/hivemind_buzz_dev stays private: going public needs an admin-reviewed request, so devvit-dev-bot (v0.0.6) is installed instead, as the rules allow. Hivemind v0.0.2 is installed (not a playtest).

Remaining for submission (user): pin today's and yesterday's posts, record the video, push a public repo, Devpost form, feedback survey. Deadline Dec 8 6:00 pm PT.

## Ideas if time remains

- Realtime live player count on the splash (`@devvit/web` realtime).
- Today's top-10 and all-time streak leaderboard screen (`lb:streak` is already written).
- Hide sample answers after 50 real players.
- Subreddit-vs-subreddit prompt mode.
