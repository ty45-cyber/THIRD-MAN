# THIRD MAN — Break the Line

A daily deterministic football-tactics puzzle, built as a Reddit **Devvit Web** interactive post.

Pass to set the trap, send a third attacker running, slip a through ball past the defensive line, then finish into the right corner. One board per UTC day, up to three ranked attempts, and a subreddit leaderboard.

## Play in Reddit

> The hackathon requires the game to run as a Reddit post. A `.zip` is **not** how Devvit apps are published — the Reddit developer portal does not accept a zip upload. Apps are uploaded with the `devvit` CLI from this project folder.

1. **Log in to the CLI**
   ```powershell
   devvit login
   devvit whoami
   ```
   `whoami` must print your Reddit username. If it says "Not currently logged in", finish the browser login flow first.

2. **Make sure your account has Developer Platform access**
   - Open <https://developers.reddit.com> with the *same* Reddit account.
   - Accept the developer terms / onboarding if prompted.
   - If the site shows no access, the account is not enrolled yet; the CLI cannot bypass that.

3. **Create a test subreddit** (or use one you moderate) with **fewer than 200 members**, e.g. `r/next_pleaser_dev`.
   - Uploaded apps can only be installed to small test subreddits.
   - You must be a moderator of it.

4. **Build and upload**
   ```powershell
   npm install
   npm run build
   devvit upload
   ```
   On the first upload the CLI creates the app (`third-man-daily`) under your account.

5. **Install and playtest**
   ```powershell
   devvit playtest next_pleaser_dev
   ```
   This installs the app in the test subreddit and opens a playtest session. `devvit install next_pleaser_dev` installs the latest uploaded build without the live session.

6. **Create the game post**
   - In the test subreddit, open the moderator menu for the app → **Create THIRD MAN Daily Post**.
   - The post is the interactive game. Open it on desktop or mobile Reddit.

### If you "can't access" the app in your Reddit developer account
- Apps appear on <https://developers.reddit.com/my/apps> only after `devvit upload` succeeds from a logged-in CLI.
- A zip in your downloads folder is not visible to Reddit. Nothing is registered until the CLI uploads it.
- `devvit whoami` tells you which account the CLI will upload as. Make sure it is the account you use on the developer portal.
- If `devvit upload` fails with an auth error, run `devvit logout` then `devvit login` again.
- If the app uploads but you can't install it, the subreddit is probably over 200 members or you are not its moderator.

## Local demo (optional, for screenshots)

The hackathon build runs in Reddit. For a quick browser preview without Reddit:

```powershell
npm run demo
```

Then open <http://localhost:4173>. This uses in-memory storage and is clearly a demo only.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Build the Reddit client + server and type-check |
| `npm test` | Run engine/daily-scenario tests |
| `npm run deploy` | `devvit upload` |
| `npm run demo` | Local browser demo on port 4173 |

## How to play

1. **PASS** (`⚽`) — tap a teammate. You become the passer and they become the receiver; the presser chases the ball.
2. **RUN** (`🏃`) — pick a third attacker (not passer/receiver) and move them forward up to 3 cells into space.
3. **THROUGH BALL** (`🎯`) — release the runner. They must be past the defensive line and no defender may sit exactly in the passing corridor.
4. **SHOOT** (`🥅`) — from the finishing zone, finish into `LEFT`, `CENTER` or `RIGHT`, avoiding the keeper's lane and blocked lanes.

Keyboard shortcuts on desktop: `1`–`4` switch action, `U` undo, `Esc` clear selection.

## Scoring & daily loop

- **Par = 1,000 pts**, **−100 pts** per extra action (minimum **700** for a goal; **0** on a non-goal).
- Up to **3 ranked attempts** per UTC day (`00:00 UTC` / `03:00 EAT` reset), verified server-side.
- Leaderboard ranks by score, then actions used, then completion time.
- Scores are replayed and validated on the server from the action log; the client cannot submit an arbitrary score.

## Architecture

```
src/
  client/    React game UI (Pitch, Tutorial, App)
  server/    Hono app on the Devvit server (API, daily selection, Redis storage)
  shared/    Deterministic engine + daily rotation/scoring, used by client, server and tests
  tests/     Solution-replay and scoring tests
```

- `devvit.json` declares the post entry (`dist/client/index.html`), server entry (`dist/server/index.js`), Redis permission and the moderator menu item.
- Daily scenario = `SCENARIOS[epochDay % 7]`, mirrored every other week, so the same board is not repeated for 14 days.
- Attempts, run tokens and leaderboard entries live in Redis, keyed per UTC day and user.

## Submission

See [`SUBMISSION.md`](./SUBMISSION.md) for a ready-to-paste Devpost description, tags, and demo-video script.
