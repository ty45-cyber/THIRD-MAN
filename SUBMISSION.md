# Devpost Submission Kit

Ready-to-paste copy for your Devpost entry. Replace the bracketed links.

## Project name

**THIRD MAN**

## Tagline / elevator pitch

A daily football-tactics puzzle for Reddit: break the defensive line with a third-man run, one board per day, three ranked attempts.

## Inspiration

Football fans know the best goals are not dribbles, they are combinations: a pass, a movement, a through ball, a finish. We wanted to turn that "third man" pattern into a small, sharp daily puzzle that Reddit communities can play together, compare scores on, and argue about in the comments.

## What it does

THIRD MAN is a daily deterministic tactics puzzle that lives inside a Reddit post.

- You control the attacking team on a 9×12 grid.
- **PASS** sets your passer and receiver, and drags a pressing defender toward the ball.
- **RUN** sends a third attacker into space (up to three cells forward).
- **THROUGH BALL** releases the runner behind the line, unless a defender is sitting in the corridor.
- **SHOOT** finishes into LEFT, CENTER or RIGHT, avoiding the keeper's lane and blocked lanes.
- Every player gets the same board for the UTC day. Up to three ranked attempts are verified server-side, and the subreddit leaderboard ranks by score, moves, then time.
- A step-by-step tutorial, undo, move history, keyboard shortcuts and a shareable result card keep it friendly on desktop and mobile.

## How we built it

- **Devvit Web** interactive post (React client + Hono server running on Reddit's Devvit runtime).
- **Deterministic shared engine** in TypeScript, used by the client, server and tests, so the client cannot fake a score: submitted action logs are replayed server-side.
- **Redis** for daily attempt counters, run tokens, per-user records, profiles/streaks and the daily leaderboard.
- **Daily rotation**: 14 authored boards, mirrored every other week, so each board returns every two weeks.
- **Vite** for the client and server bundles, **Vitest** for solution-replay and scoring tests.

## Challenges we ran into

- Keeping the game fair: every authored board is replayed by an automated solver and a test suite so each daily puzzle has a verified winning line.
- Making the in-post experience feel like a real game inside an iframe: compact layout, large touch targets, clear feedback, and no external assets or fonts.
- Preventing score spoofing: the server owns the board, the attempt budget, and the final score.

## Accomplishments we're proud of

- A complete daily loop: puzzle, tutorial, attempts, score, streak, leaderboard, share.
- The whole game is deterministic and test-covered.
- One board that works on mobile Reddit and desktop.

## What we learned

Small games get much better when the rules are legible: showing the runner's legal cells, previewing pass lanes, and explaining a rejected move immediately did more for fun than adding mechanics.

## What's next

- Community-authored boards and a weekly "hard mode" ladder.
- Assist/points breakdown after each goal.
- More formations and defensive behaviors.

## Built with

`devvit` `reddit` `typescript` `react` `hono` `vite` `redis` `vitest` `svg`

## Links

- Play on Reddit: [https://www.reddit.com/r/next_pleaser_dev/](https://www.reddit.com/r/next_pleaser_dev/)
- Source: [https://github.com/yourname/third5](https://github.com/yourname/third5)
- Demo video: [https://youtu.be/...](https://youtu.be/...)

---

## Demo video script (~90 seconds)

Record inside Reddit (desktop or mobile) so the judges see it running as a real post.

| Time | Shot | Voiceover |
| --- | --- | --- |
| 0:00–0:08 | Feed, then open the THIRD MAN post | "This is THIRD MAN, a daily football-tactics puzzle that lives in a Reddit post." |
| 0:08–0:18 | Tutorial overlay, flip through steps | "Every day there is one board. Pass, run, through ball, finish." |
| 0:18–0:30 | PASS: tap teammate, defenders shift | "The pass sets your passer and receiver and drags the presser out." |
| 0:30–0:42 | RUN: tap third attacker, yellow dots, move | "Now the third man attacks the space. The glowing dots are the legal runs." |
| 0:42–0:52 | THROUGH: tap runner | "Through ball beats the line if the corridor is clean." |
| 0:52–1:02 | SHOOT: pick L / C / R, goal animation | "Finish into the right corner. Goal, confetti, score." |
| 1:02–1:14 | Result card + leaderboard | "Fewer moves means more points. Three ranked attempts a day, and a subreddit leaderboard." |
| 1:14–1:24 | Refresh / another player's score | "Everyone gets the same board at 00:00 UTC. See you in the comments." |
| 1:24–1:30 | Logo + subreddit name | "THIRD MAN. Break the line." |

Tips: use a 1080p or 720p capture, keep the pitch fully visible, and show a failed attempt too (e.g. an intercepted through ball) so the defensive logic is clear.

---

## Devpost "additional info" / judge notes

- The app is a **Devvit Web interactive post**; the game runs inside Reddit, not on an external site.
- To test: log in to the Reddit developer CLI (`devvit login`), `npm install && npm run build`, `devvit upload`, then `devvit playtest next_pleaser_dev` (or install to any subreddit under 200 members that you moderate) and create the post from the moderator menu.
- Judge subreddit: [add the public test subreddit you want judges to use].
- No external assets, fonts or APIs are required at runtime.
