import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { context, createServer, getServerPort, reddit } from "@devvit/web/server";
import { calcScore, getUtcDateInfo, mirrorScenario } from "../shared/daily.js";
import { replayLog } from "../shared/engine.js";
import type { Action } from "../shared/types.js";
import { SCENARIOS, toPublic } from "./scenarios.js";
import { consumeAndSave, getLeaderboard, getProfile, startRun } from "./storage.js";

const app = new Hono();
const today = () => { const info = getUtcDateInfo(); const raw = SCENARIOS[info.baseIndex]; return { ...info, raw, pub: mirrorScenario(toPublic(raw), info.mirrored) }; };

app.get("/api/daily", async (c) => {
  const { dateKey, pub } = today();
  const u = await reddit.getCurrentUser().catch(() => null);
  let streak = 0;
  if (u?.id) { try { streak = Number((await getProfile(u.id)).streak ?? 0); } catch { streak = 0; } }
  return c.json({ dateKey, scenario: pub, loggedIn: Boolean(u?.id), username: u?.username ?? "Guest", subreddit: context.subredditName ?? "", streak });
});

app.post("/api/run/start", async (c) => {
  const u = await reddit.getCurrentUser().catch(() => null);
  if (!u?.id) return c.json({ mode: "UNRANKED" });
  const { dateKey, pub } = today();
  const res = await startRun(u.id, u.username, dateKey, pub.id);
  return "error" in res ? c.json({ error: res.error }, 400) : c.json({ mode: "RANKED", ...res });
});

app.post("/api/run/submit", async (c) => {
  const u = await reddit.getCurrentUser().catch(() => null);
  if (!u?.id) return c.json({ error: "AUTH_REQUIRED" }, 401);
  const body = await c.req.json<{ token?: string; log?: Action[] }>().catch(() => null);
  if (!body?.token || !Array.isArray(body.log) || body.log.length > 6) return c.json({ error: "INVALID_ACTION_LOG" }, 400);
  const { dateKey, pub } = today();
  const saved = await consumeAndSave(body.token, u.id, dateKey, () => {
    const final = replayLog(pub, dateKey, body.log!);
    const goal = final.phase === "GOAL";
    const score = calcScore(goal, final.actionsUsed, pub.par);
    return { score, actions: final.actionsUsed, goal, payload: { phase: final.phase, reason: final.reason, score, actionsUsed: final.actionsUsed, par: pub.par } };
  });
  return "error" in saved ? c.json({ error: saved.error }, 400) : c.json(saved.result);
});

app.get("/api/leaderboard", async (c) => {
  const { dateKey } = today();
  const u = await reddit.getCurrentUser().catch(() => null);
  try {
    return c.json(await getLeaderboard(dateKey, u?.id));
  } catch {
    // Redis isn't available outside the Reddit runtime (e.g. local preview).
    return c.json({ top: [], me: null, rank: null });
  }
});

app.post("/internal/menu/create-game-post", async (c) => {
  const post = await reddit.submitCustomPost({ subredditName: context.subredditName!, title: "THIRD MAN — Daily Football Tactics Puzzle", entry: "default" });
  return c.json({ navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}` });
});

serve({ fetch: app.fetch, createServer, port: getServerPort() });
