// Local demo server: runs the game in a normal browser with in-memory storage.
// For recording / screenshots only - never deployed to Reddit.
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { calcScore, getUtcDateInfo, mirrorScenario } from "../shared/daily.js";
import { replayLog } from "../shared/engine.js";
import type { Action } from "../shared/types.js";
import { SCENARIOS, toPublic } from "./scenarios.js";

const app = new Hono();
const today = () => {
  const info = getUtcDateInfo();
  const raw = SCENARIOS[info.baseIndex];
  return { ...info, pub: mirrorScenario(toPublic(raw), info.mirrored) };
};

const board = [
  { username: "tiki_taka", score: 1000, actions: 4, elapsed: 41_000 },
  { username: "gegenpress", score: 900, actions: 5, elapsed: 55_000 },
  { username: "false_nine", score: 800, actions: 6, elapsed: 72_000 },
];
const recordBest = (username: string, score: number, actions: number) => {
  const i = board.findIndex((r) => r.username === username);
  if (i === -1) board.push({ username, score, actions, elapsed: 60_000 });
  else if (score > board[i].score) board[i] = { username, score, actions, elapsed: 60_000 };
  board.sort((a, b) => b.score - a.score || a.actions - b.actions);
};

app.get("/api/daily", (c) => {
  const { dateKey, pub } = today();
  return c.json({ dateKey, scenario: pub, loggedIn: true, username: "DemoPlayer", subreddit: "third5_dev", streak: 2 });
});

app.post("/api/run/start", (c) => c.json({ mode: "RANKED", token: "local-demo", attempt: 1, remaining: 3 }));

app.post("/api/run/submit", async (c) => {
  const body = await c.req.json<{ token?: string; log?: Action[] }>().catch(() => null);
  if (!body?.log?.length) return c.json({ error: "INVALID_ACTION_LOG" }, 400);
  const { dateKey, pub } = today();
  const final = replayLog(pub, dateKey, body.log);
  const score = calcScore(final.phase === "GOAL", final.actionsUsed, pub.par);
  recordBest("DemoPlayer", score, final.actionsUsed);
  return c.json({ phase: final.phase, reason: final.reason, score, actionsUsed: final.actionsUsed, par: pub.par });
});

app.get("/api/leaderboard", (c) => {
  const me = board.find((r) => r.username === "DemoPlayer") ?? null;
  return c.json({ top: board.slice(0, 10), me, rank: me ? board.indexOf(me) + 1 : null });
});

app.use("/*", serveStatic({ root: "./dist/client" }));
app.get("*", serveStatic({ path: "./dist/client/index.html" }));

serve({ fetch: app.fetch, port: 4173 }, (info) => {
  console.log(`\n  THIRD MAN local demo → http://localhost:${info.port}\n`);
});
