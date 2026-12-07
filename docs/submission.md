# Hivemind: Devpost submission kit

Paste-ready text for the Devpost form, links to fill in, and a video script.

## Links

| Field | Value |
| --- | --- |
| App listing | https://developers.reddit.com/apps/hivemind-buzz |
| Test subreddit | https://www.reddit.com/r/hivemind_buzz_dev (private; devvit-dev-bot installed so admins and judges can join) |
| Demo post | _today's Hivemind post URL (pin it)_ |
| Repository | https://github.com/anjaneykumar7/hivemind-buzz |
| Video | _YouTube or Vimeo URL, under 1 minute_ |
| Devpost draft | https://devpost.com/submit-to/31644-reddit-s-game-of-the-day-hackathon/manage/submissions/1340028-hivemind/finalization (registered as Feisty-Somewhere-588; draft saved, not submitted) |

## Tagline

Think like Reddit. One prompt a day, three answers, and you score by matching the hive.

## Description

**Hivemind** is a daily game about guessing what everyone else will say.

Every day a new post asks one prompt, like *Name something you find in a fridge*. You give three answers and lock in. At 00:00 UTC the day closes and the post turns into a reveal: the top 8 answers as animated bars, the ones you matched highlighted, your points, and where you rank ("Top 12% of 340 players"). The next prompt is already live in a new post.

**Why it feels like Reddit**
- The answers *are* the community. The board is literally what the subreddit thinks, and every day is a small poll of the hive mind.
- **Streak flair.** Playing on consecutive days grows your user flair in the subreddit: 🐝 Larva → Drone (3 days) → Worker (7) → Forager (14) → Queen (30), shown next to your name everywhere you comment.
- **Share to the comments.** One tap posts "u/you's Hivemind #12: milk, eggs, cheese 🧠 (5-day streak)" so the comment section becomes the argument about who was right. It's always optional.
- **Community prompts.** Anyone can suggest tomorrow's prompt from the locked-in screen. Mods approve or edit it from the subreddit menu, and it runs with credit to its author.

**Scoring**
Each answer earns the percentage of players who gave the same answer, plus +10 for matching the #1 answer. Answers given by fewer than 2 players never score or show, so there's no gaming it with a joke answer. Close variants merge automatically: "Car keys" and "keys", "cookie" and "Cookies", "TV remote" and "remote". The game warns you instantly if two of your answers count as the same.

**Daily content that runs itself**
A scheduler closes each day at 00:00 UTC, scores every player, and posts the next prompt: community prompts first, then a 15-prompt starter bank. Starter prompts include a few sample answers so a brand-new subreddit's first reveal is never empty, and the reveal says when samples are included. Mods get menu items to start the game, approve prompts, queue their own, and run the midnight rollover early for demos.

**Built with**
Devvit Web: a React 19 client with an in-feed splash (the prompt, a live honeycomb player count, and a Play button) and an expanded game view; a Hono server; Redis for answers, counts, scores and streaks; the Reddit API for posts, flair and comments; the scheduler; mod menu items and forms. It works in light and dark mode and on phones.

**Built carefully**
One play per user per day is enforced atomically. The midnight rollover is idempotent and locked, so the cron and a mod can't double-run it, and a day opened just before midnight isn't closed minutes later. A three-day end-to-end simulation (`npm run test:sim`) checks every score and rank against hand-computed values, and a local preview runs the real UI without Reddit.

## Testing instructions for judges

1. Open the demo post in r/hivemind_buzz_dev and tap **Play: give 3 answers**.
2. Enter three answers and lock in. Try typing "milk" and "Milk" to see the duplicate warning.
3. Optionally tap **Share my answers in the comments**.
4. Open the previous day's post (pinned) to see a finished reveal with scores.
5. Mods of a test subreddit can use the subreddit menu item **Hivemind: close today and open the next day** to see a reveal immediately.

## Video script (under 60 seconds)

Record on a phone in the Reddit app, or a narrow browser window.

| Time | Show | Say (or caption) |
| --- | --- | --- |
| 0–5s | The splash post in the feed, honeycomb counting players | "Hivemind: one prompt a day. Can you think like Reddit?" |
| 5–18s | Tap Play, type three answers, show the duplicate warning, lock in | "Give three answers. Close variants merge, so 'keys' and 'car keys' count together." |
| 18–25s | Locked-in screen: streak, countdown, Share to comments | "Lock in, share your picks to the comments, and come back at midnight UTC." |
| 25–40s | Yesterday's post: bars animate, matched answers highlight, points and Top % | "Every answer scores the percentage of players who said it, plus a bonus for the number one answer." |
| 40–50s | A comment with the 🐝 streak flair next to the name | "Daily streaks grow your flair from Larva to Queen." |
| 50–58s | Mod menu: review a suggested prompt | "And the community writes tomorrow's prompts." |

## Required APIs (stage one checklist)

- Devvit Web interactive post with two entrypoints (inline splash, expanded game).
- Redis, Reddit API (submitCustomPost, setUserFlair, submitComment as the user), scheduler cron, menu items, forms, app install trigger.
