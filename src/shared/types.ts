export type Lane = "LEFT" | "CENTER" | "RIGHT";
export type Role = "INITIATOR" | "LINK" | "RUNNER" | "DECOY";
export type DefenderRole = "PRESS" | "MARK" | "COVER";
export type Phase = "READY" | "IN_PROGRESS" | "GOAL" | "TURNOVER" | "SAVED" | "OUT_OF_ACTIONS";

export interface Pos { x: number; y: number; }
export interface Attacker extends Pos { id: string; tag: string; role?: Role; }
export interface Defender extends Pos { id: string; profile: DefenderRole; anchor: Pos; }
export interface Zone { minX: number; maxX: number; maxY: number; }

export type Action =
  | { type: "PASS"; targetId: string }
  | { type: "RUN"; actorId: string; to: Pos }
  | { type: "THROUGH_BALL"; targetId: string }
  | { type: "SHOOT"; lane: Lane };

export interface ScenarioPublic {
  id: string; title: string; prompt: string; difficulty: "EASY" | "MEDIUM" | "HARD";
  attackers: Attacker[]; defenders: Defender[]; gkLane: Lane;
  carrierId: string; par: number; budget: number; maxPassRange: number; zone: Zone;
}

export interface GameState {
  scenarioId: string; dateKey: string; attackers: Attacker[]; defenders: Defender[];
  gkLane: Lane; carrierId: string; initiatorId?: string; linkId?: string; runnerId?: string;
  runDone: boolean; throughDone: boolean; actionsUsed: number; budget: number;
  maxPassRange: number; zone: Zone; phase: Phase; reason: string; log: Action[];
}

export type ErrorCode =
  | "AUTH_REQUIRED" | "ATTEMPTS_EXHAUSTED" | "RUN_EXPIRED" | "RUN_ALREADY_SUBMITTED"
  | "INVALID_ACTION_LOG" | "STALE_CHALLENGE" | "RATE_LIMITED";