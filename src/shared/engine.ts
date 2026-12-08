import type { Action, Defender, GameState, Pos } from "./types.js";

const LANE_GOAL: Record<string, Pos> = { LEFT: { x: 3, y: 0 }, CENTER: { x: 4, y: 0 }, RIGHT: { x: 5, y: 0 } };
const inBounds = (p: Pos) => p.x >= 0 && p.x <= 8 && p.y >= 0 && p.y <= 11;
const manhattan = (a: Pos, b: Pos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function rayCells(a: Pos, b: Pos): Pos[] {
  const out: Pos[] = [];
  let x0 = a.x, y0 = a.y;
  const dx = Math.abs(b.x - x0), dy = Math.abs(b.y - y0), sx = x0 < b.x ? 1 : -1, sy = y0 < b.y ? 1 : -1;
  let err = dx - dy;
  while (x0 !== b.x || y0 !== b.y) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
    if (x0 !== b.x || y0 !== b.y) out.push({ x: x0, y: y0 });
  }
  return out;
}

function stepToward(from: Pos, target: Pos, blocked: Set<string>): Pos {
  const dir = Math.sign(target.x - from.x);
  return [{ x: from.x, y: from.y - 1 }, { x: from.x, y: from.y + 1 }, { x: from.x - 1, y: from.y }, { x: from.x + 1, y: from.y }]
    .filter((p) => inBounds(p) && !blocked.has(`${p.x},${p.y}`))
    .sort((a, b) => manhattan(a, target) - manhattan(b, target) || a.y - b.y || (dir !== 0 && a.x !== b.x ? dir * (a.x - b.x) : a.x - b.x))[0] ?? from;
}

function reactDefenders(st: GameState, act: Action, carrier: Pos, runner?: Pos): Defender[] {
  const moved = new Set<string>(), occ = new Set(st.attackers.map((a) => `${a.x},${a.y}`));
  const sorted = [...st.defenders].sort((a, b) => a.id.localeCompare(b.id));
  for (const d of sorted) {
    const goal = act.type === "PASS" && d.profile === "PRESS" ? carrier : act.type === "RUN" && d.profile === "MARK" && runner ? runner : d.anchor;
    const blocked = new Set([...occ, ...sorted.filter((o) => o.id !== d.id).map((o) => `${o.x},${o.y}`)]);
    if (!moved.has(d.id)) { Object.assign(d, stepToward(d, goal, blocked)); moved.add(d.id); }
  }
  return sorted;
}

export function applyAction(prev: GameState, act: Action): GameState {
  if (prev.phase !== "READY" && prev.phase !== "IN_PROGRESS") return prev;
  if (prev.actionsUsed >= prev.budget) return { ...prev, phase: "OUT_OF_ACTIONS", reason: "No actions left" };
  const s: GameState = { ...structuredClone(prev), actionsUsed: prev.actionsUsed + 1, log: [...prev.log, act], phase: "IN_PROGRESS", reason: "" };
  const byId = (id?: string) => s.attackers.find((a) => a.id === id), carrier = byId(s.carrierId)!;
  if (act.type === "PASS") {
    const t = byId(act.targetId);
    if (!t || t.id === carrier.id || manhattan(carrier, t) > s.maxPassRange) return { ...prev, reason: "Invalid pass" };
    const hit = s.defenders.find((d) => rayCells(carrier, t).some((c) => c.x === d.x && c.y === d.y));
    s.initiatorId = carrier.id; s.linkId = t.id; s.carrierId = t.id;
    s.defenders = reactDefenders(s, act, t, byId(s.runnerId));
    return hit ? { ...s, phase: "TURNOVER", reason: `Intercepted by ${hit.id}` } : s;
  }
  if (act.type === "RUN") {
    const r = byId(act.actorId);
    if (!r || !s.linkId || r.id === s.initiatorId || r.id === s.linkId || !inBounds(act.to) || act.to.y >= r.y || manhattan(r, act.to) > 3) return { ...prev, reason: "Invalid run" };
    if (s.attackers.some((a) => a.x === act.to.x && a.y === act.to.y) || s.defenders.some((d) => d.x === act.to.x && d.y === act.to.y)) return { ...prev, reason: "Cell occupied" };
    r.x = act.to.x; r.y = act.to.y; s.runnerId = r.id; s.runDone = true;
    s.defenders = reactDefenders(s, act, carrier, r);
    return s;
  }
  if (act.type === "THROUGH_BALL") {
    const r = byId(act.targetId);
    if (!r || !s.runDone || s.carrierId !== s.linkId || r.id !== s.runnerId) return { ...prev, reason: "Invalid through ball" };
    const corridor = rayCells(carrier, r), intDef = s.defenders.find((d) => corridor.some((c) => manhattan(d, c) === 0));
    s.carrierId = r.id; s.throughDone = true; s.defenders = reactDefenders(s, act, r, r);
    const medY = [...s.defenders].map((d) => d.y).sort((a, b) => a - b)[1];
    if (intDef) return { ...s, phase: "TURNOVER", reason: `Cut out by ${intDef.id}` };
    return r.y < medY ? s : { ...s, phase: "TURNOVER", reason: "Runner not past defensive line" };
  }
  const shooter = byId(s.carrierId);
  if (!shooter || !s.throughDone || shooter.id !== s.runnerId || shooter.y > s.zone.maxY || shooter.x < s.zone.minX || shooter.x > s.zone.maxX) return { ...prev, reason: "Not in finishing zone" };
  const blk = s.defenders.find((d) => rayCells(shooter, LANE_GOAL[act.lane]).some((c) => manhattan(d, c) === 0));
  s.defenders = reactDefenders(s, act, shooter, shooter);
  if (blk) return { ...s, phase: "SAVED", reason: `Blocked by ${blk.id} (${act.lane})` };
  if (s.gkLane === act.lane) return { ...s, phase: "SAVED", reason: `Saved by keeper (${act.lane})` };
  return { ...s, phase: "GOAL", reason: `Goal via ${act.lane}!` };
}

export const initState = (sc: { id: string; attackers: GameState["attackers"]; defenders: GameState["defenders"]; gkLane: GameState["gkLane"]; carrierId: string; par: number; budget: number; maxPassRange: number; zone: GameState["zone"] }, dateKey: string): GameState => ({
  scenarioId: sc.id, dateKey, attackers: structuredClone(sc.attackers), defenders: structuredClone(sc.defenders),
  gkLane: sc.gkLane, carrierId: sc.carrierId, runDone: false, throughDone: false, actionsUsed: 0,
  budget: Math.min(sc.budget, sc.par + 2, 6), maxPassRange: sc.maxPassRange, zone: { ...sc.zone },
  phase: "READY", reason: "", log: [],
});

export const replayLog = (sc: Parameters<typeof initState>[0], dateKey: string, log: Action[]): GameState =>
  log.reduce((st, act) => applyAction(st, act), initState(sc, dateKey));