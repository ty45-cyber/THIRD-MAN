import type { Action, ScenarioPublic } from "./types.js";

const DAY_MS = 86_400_000;
const LANE_MAP = { LEFT: "RIGHT", CENTER: "CENTER", RIGHT: "LEFT" } as const;

export function getUtcDateInfo(nowMs = Date.now()) {
  const epochDay = Math.floor(nowMs / DAY_MS);
  const dateKey = new Date(epochDay * DAY_MS).toISOString().slice(0, 10);
  return {
    epochDay,
    dateKey,
    baseIndex: ((epochDay % 7) + 7) % 7,
    mirrored: Math.floor(epochDay / 7) % 2 !== 0,
  };
}

export function mirrorAction(a: Action): Action {
  if (a.type === "RUN") return { ...a, to: { x: 8 - a.to.x, y: a.to.y } };
  if (a.type === "SHOOT") return { ...a, lane: LANE_MAP[a.lane] };
  return a;
}

export function mirrorScenario(s: ScenarioPublic, mirrored: boolean): ScenarioPublic {
  if (!mirrored) return structuredClone(s);
  const mx = (x: number) => 8 - x;
  return {
    ...structuredClone(s),
    gkLane: LANE_MAP[s.gkLane],
    zone: { minX: 8 - s.zone.maxX, maxX: 8 - s.zone.minX, maxY: s.zone.maxY },
    attackers: s.attackers.map((a) => ({ ...a, x: mx(a.x) })),
    defenders: s.defenders.map((d) => ({ ...d, x: mx(d.x), anchor: { ...d.anchor, x: mx(d.anchor.x) } })),
  };
}

export const calcScore = (goal: boolean, actionsUsed: number, par: number): number =>
  goal ? Math.max(700, 1000 - 100 * Math.max(0, actionsUsed - par)) : 0;