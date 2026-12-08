import { redis } from "@devvit/web/server";

const TTL_30D = 30 * 86_400;
const kAtt = (d: string, u: string) => `thirdman:daily:${d}:attempts:${u}`;
const kRec = (d: string, u: string) => `thirdman:daily:${d}:record:${u}`;
const kLb = (d: string) => `thirdman:daily:${d}:leaderboard`;
const kRun = (t: string) => `thirdman:run:${t}`;
const kProf = (u: string) => `thirdman:profile:${u}`;
const kCurrent = (d: string, u: string) => `thirdman:daily:${d}:current:${u}`;

export async function startRun(userId: string, username: string, dateKey: string, scenarioId: string) {
  // Reuse the player's open run for today so a page refresh doesn't burn an attempt.
  const current = await redis.get(kCurrent(dateKey, userId));
  if (current) {
    const raw = await redis.get(kRun(current));
    if (raw) {
      const run = JSON.parse(raw);
      if (!run.result && run.dateKey === dateKey) return { token: current, attempt: run.attempt, remaining: Math.max(0, 3 - run.attempt), resumed: true };
    }
  }
  const used = Number((await redis.get(kAtt(dateKey, userId))) ?? "0");
  if (used >= 3) return { error: "ATTEMPTS_EXHAUSTED" as const };
  const attempt = await redis.incrBy(kAtt(dateKey, userId), 1);
  await redis.expire(kAtt(dateKey, userId), TTL_30D);
  const token = crypto.randomUUID();
  await redis.set(kRun(token), JSON.stringify({ userId, username, dateKey, scenarioId, attempt, startedAt: Date.now(), result: null }), { expiration: new Date(Date.now() + 7_200_000) });
  await redis.set(kCurrent(dateKey, userId), token, { expiration: new Date(Date.now() + 7_200_000) });
  return { token, attempt, remaining: Math.max(0, 3 - attempt) };
}

export async function consumeAndSave(token: string, userId: string, dateKey: string, evalFn: (startedAt: number) => { score: number; actions: number; goal: boolean; payload: unknown }) {
  const raw = await redis.get(kRun(token));
  if (!raw) return { error: "RUN_EXPIRED" as const };
  const run = JSON.parse(raw);
  if (run.userId !== userId) return { error: "AUTH_REQUIRED" as const };
  if (run.dateKey !== dateKey) return { error: "STALE_CHALLENGE" as const };
  if (run.result) return { ok: true as const, result: run.result, idempotent: true };
  const { score, actions, goal, payload } = evalFn(run.startedAt);
  const elapsed = Math.max(1, Date.now() - run.startedAt);
  const prevRaw = await redis.get(kRec(dateKey, userId));
  const prev = prevRaw ? JSON.parse(prevRaw) : null;
  const better = !prev || score > prev.score || (score === prev.score && (actions < prev.actions || (actions === prev.actions && elapsed < prev.elapsed)));
  if (better) {
    await redis.set(kRec(dateKey, userId), JSON.stringify({ userId, username: run.username, score, actions, elapsed }), { expiration: new Date(Date.now() + TTL_30D * 1000) });
    await redis.zAdd(kLb(dateKey), { member: userId, score });
  }
  if (goal) {
    const prof = await redis.hGetAll(kProf(userId));
    const yest = new Date(Date.parse(dateKey) - 86_400_000).toISOString().slice(0, 10);
    const streak = prof.last === dateKey ? Number(prof.streak || 1) : prof.last === yest ? Number(prof.streak || 0) + 1 : 1;
    await redis.hSet(kProf(userId), { last: dateKey, streak: String(streak), best: String(Math.max(streak, Number(prof.best || 0))) });
  }
  run.result = payload;
  await redis.set(kRun(token), JSON.stringify(run), { expiration: new Date(Date.now() + 7_200_000) });
  await redis.del(kCurrent(dateKey, userId));
  return { ok: true as const, result: payload };
}

export async function getProfile(userId: string) {
  return redis.hGetAll(kProf(userId));
}

export async function getLeaderboard(dateKey: string, userId?: string) {
  const topIds = await redis.zRange(kLb(dateKey), 0, 24, { by: "rank", reverse: true });
  const rows = (await Promise.all(topIds.map(async (e) => JSON.parse((await redis.get(kRec(dateKey, e.member))) || "null")))).filter(Boolean)
    .sort((a, b) => b.score - a.score || a.actions - b.actions || a.elapsed - b.elapsed);
  const me = userId ? JSON.parse((await redis.get(kRec(dateKey, userId))) || "null") : null;
  return { top: rows.slice(0, 10), me, rank: me ? rows.findIndex((r) => r.userId === userId) + 1 : null };
}