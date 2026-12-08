import { describe, expect, it } from "vitest";
import { SCENARIOS, toPublic } from "../server/scenarios.js";
import { calcScore, getUtcDateInfo, mirrorAction, mirrorScenario } from "../shared/daily.js";
import { applyAction, initState, replayLog } from "../shared/engine.js";

describe("THIRD MAN V1 engine & daily rules", () => {
  it("replays every base and mirrored canonical solution to GOAL", () => {
    for (const sc of SCENARIOS) {
      for (const mirrored of [false, true]) {
        const board = mirrorScenario(toPublic(sc), mirrored);
        const log = mirrored ? sc.solution.map(mirrorAction) : sc.solution;
        expect(replayLog(board, "2026-12-01", log).phase).toBe("GOAL");
      }
    }
  });

  it("blocks direct pass-and-shoot without third-man sequence", () => {
    const board = toPublic(SCENARIOS[0]);
    const direct = applyAction(applyAction(initState(board, "2026-12-01"), { type: "PASS", targetId: "B" }), { type: "SHOOT", lane: "RIGHT" });
    expect(direct.phase).not.toBe("GOAL");
  });

  it("computes par score, penalties, zero non-goal and UTC rotation", () => {
    expect(calcScore(true, 4, 4)).toBe(1000);
    expect(calcScore(true, 6, 4)).toBe(800);
    expect(calcScore(true, 10, 4)).toBe(700);
    expect(calcScore(false, 4, 4)).toBe(0);
    const d0 = getUtcDateInfo(Date.UTC(2026, 11, 1, 0, 0, 0));
    const d1 = getUtcDateInfo(Date.UTC(2026, 11, 2, 0, 0, 0));
    expect(d0.dateKey).toBe("2026-12-01");
    expect(d1.baseIndex).toBe((d0.baseIndex + 1) % 7);
  });
});