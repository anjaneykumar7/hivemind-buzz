# Hivemind

**Think like Reddit.** One prompt a day. Give 3 answers. You score when your answers match what everyone else said. Tomorrow, the hive reveals itself.

Built on Reddit's Developer Platform with Devvit Web (React client, Hono server, Redis) for Reddit's Game of the Day Hackathon.

![Hivemind: one prompt a day, three answers, score by matching the hive](docs/gallery/gallery-1-hivemind.png)

## How to play

1. Open today's Hivemind post and tap **Play**.
2. Type 3 answers to the prompt (for example, *Name something people lose all the time*). One or two words work best. Close variants count as the same answer: "Car keys" and "keys", "cookie" and "Cookies", "TV remote" and "remote".
3. Lock in. You get one play per day. Tap **Share my answers in the comments** if you want to argue about them (it's always optional, and the comment names you: "u/you's Hivemind #12: …").
4. At 00:00 UTC the day closes. Open the post again to see the top 8 answers, your points, and where you rank.

**Scoring:** each answer earns the percentage of players who gave the same answer (an answer 40% of players gave = 40 points). Matching the #1 answer earns a +10 bonus (if answers tie for #1, they all get it). Answers given by fewer than 2 players don't score or appear on the board. "Top X%" ranks you against everyone who played that day; tied scores share a rank.

**Streaks and flair:** play on consecutive days to build a streak. Your user flair in the subreddit shows your rank: Larva, Drone (3 days), Worker (7), Forager (14), Queen (30).

**Prompts from the community:** anyone can suggest a prompt from the locked-in screen. Mods approve them, and approved prompts run with credit to the author.

## Screenshots

![Answer three, get warned about duplicates, lock in](docs/gallery/gallery-2-answer-and-lock-in.png)

![The reveal at 00:00 UTC, in light and dark mode](docs/gallery/gallery-3-the-reveal.png)

![The in-feed post while the day is open and after it closes](docs/gallery/gallery-4-daily-posts.png)

## For moderators

Installing the app creates the first day's post. Subreddit menu items (mods only):

| Menu item | What it does |
| --- | --- |
| Hivemind: start or open today | Creates today's post if there isn't one, then opens it |
| Hivemind: close today and open the next day | Runs the midnight rollover now (testing and demos). A day opened in the last hour before 00:00 UTC runs until the following midnight, so the scheduler never closes it minutes after it opens. |
| Hivemind: review suggested prompts | Approve, edit or reject the oldest suggestion |
| Hivemind: queue a prompt | Add your own prompt to the queue |

Queued prompts run first, oldest first. When the queue is empty, the app uses its 15-prompt starter bank. Starter prompts include a small set of sample answers (12 sample players) so the first reveal is never empty; the reveal labels boards that include them.

## Development

Requires Node 24+.

```bash
npm install
npm run login     # devvit login
npm run dev       # devvit playtest in your test subreddit
npm run test:unit # answer normalization tests
npm run test:sim  # three-day end-to-end simulation of the server
npm run preview   # the real UI and API on http://localhost:5199, no Reddit needed
npm run deploy    # type-check, lint, upload
```

### Testing without Reddit

`tools/sim/` holds an in-memory stand-in for `@devvit/web/server` (Redis, Reddit API and request context, with Redis ordering rules).

- `npm run test:sim` drives the real Hono routes (API, mod menu, forms, scheduler, install trigger) through three days with several players and checks every score and "Top X%" against hand-computed values, plus streaks, flair, sharing, prompt suggestions, rollover locking and the midnight-cron guard.
- `npm run preview` serves the real client and API locally with bot players and buttons to switch user and roll the day over, for checking every screen at phone size in light and dark mode.

### Layout

```
devvit.json                    App config: entrypoints, menu, forms, scheduler, permissions
src/shared/normalize.ts        Answer cleanup, plural/alias merging, validation (client + server)
src/shared/api.ts              Request/response types
src/server/core/store.ts       Redis data model, scoring, streaks, daily rollover
src/server/core/prompts.ts     Starter prompt bank with sample answers and aliases
src/server/routes/api.ts       /api/state, /api/answer, /api/share, /api/suggest
src/server/routes/menu.ts      Mod menu actions
src/server/routes/forms.ts     Prompt review / queue forms
src/server/routes/scheduler.ts Daily 00:00 UTC rollover task
src/client/splash.tsx          In-feed view: prompt, live player count, Play button
src/client/game.tsx            Expanded view: answer, locked-in and reveal screens
tools/sim/                     In-memory Devvit fake, end-to-end scenario, local preview
```

### Redis keys

| Key | Type | Holds |
| --- | --- | --- |
| `meta` | hash | current day number, starter bank position |
| `day:{n}` | hash | prompt, aliases, author, postId, status, closesAt, samplePlayers |
| `day:{n}:counts` | sorted set | normalized answer → number of players |
| `day:{n}:display` | hash | normalized answer → display spelling |
| `day:{n}:players` | hash | userId → that player's answers (JSON) |
| `day:{n}:scores` | sorted set | userId → day score, written at rollover |
| `day:{n}:toppct` | hash | userId → "Top X%" for that day, written at rollover |
| `user:{id}` | hash | username, streak, best, lastDay, total |
| `post:{postId}` | string | day number the post shows |
| `prompts:queue` / `prompts:pending` | sorted sets | approved / suggested prompts |
| `lb:streak` | sorted set | username → best streak |

Days are numbered rather than dated, so the mod "rollover now" action and the midnight scheduler move through days the same way, and streaks stay correct during testing.
