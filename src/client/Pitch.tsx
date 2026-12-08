import type { GameState, Lane, Pos } from "../shared/types.js";

interface Props {
  state: GameState; selectedId?: string; mode: "PASS" | "RUN" | "THROUGH_BALL" | "SHOOT";
  onPickAttacker: (id: string) => void; onPickCell: (p: Pos) => void; onShoot: (lane: Lane) => void;
}

const LANES: { lane: Lane; x: number; label: string }[] = [
  { lane: "LEFT", x: 3, label: "L" }, { lane: "CENTER", x: 4, label: "C" }, { lane: "RIGHT", x: 5, label: "R" },
];

const manhattan = (a: Pos, b: Pos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

const DEF_COLOR: Record<string, string> = { PRESS: "#ef4444", MARK: "#f97316", COVER: "#a855f7" };
const DEF_LABEL: Record<string, string> = { PRESS: "P", MARK: "M", COVER: "C" };
const DEF_NAME: Record<string, string> = { PRESS: "Presser", MARK: "Marker", COVER: "Cover" };

export function Pitch({ state: st, selectedId, mode, onPickAttacker, onPickCell, onShoot }: Props) {
  const w = 360, h = 460, pad = 18, cw = (w - pad * 2) / 9, ch = (h - pad * 2) / 12;
  const cx = (x: number) => pad + x * cw + cw / 2, cy = (y: number) => pad + y * ch + ch / 2;
  const occ = new Set([...st.attackers.map((a) => `${a.x},${a.y}`), ...st.defenders.map((d) => `${d.x},${d.y}`)]);
  const carrier = st.attackers.find((a) => a.id === st.carrierId)!;
  const done = ["GOAL", "TURNOVER", "SAVED", "OUT_OF_ACTIONS"].includes(st.phase);

  const validPass = mode === "PASS" && !done
    ? st.attackers.filter((a) => a.id !== st.carrierId && manhattan(carrier, a) <= st.maxPassRange)
    : [];
  const validPassIds = new Set(validPass.map((a) => a.id));

  const validThrough = mode === "THROUGH_BALL" && st.runDone && !done && st.runnerId ? new Set([st.runnerId]) : new Set<string>();

  const validRunActors = mode === "RUN" && st.initiatorId && !st.runDone && !done
    ? new Set(st.attackers.filter((a) => a.id !== st.initiatorId && a.id !== st.linkId).map((a) => a.id))
    : new Set<string>();

  const selectedAtt = selectedId ? st.attackers.find((a) => a.id === selectedId) : undefined;
  const validCells = mode === "RUN" && selectedAtt && !done
    ? Array.from({ length: 9 }, (_, x) => Array.from({ length: 12 }, (_, y) => ({ x, y }))).flat()
      .filter((p) => !occ.has(`${p.x},${p.y}`) && p.y < selectedAtt.y && manhattan(selectedAtt, p) <= 3)
    : [];

  const shooting = mode === "SHOOT" && !done;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Tactical football pitch" className="tm-pitch">
      <defs>
        <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#166534" />
          <stop offset="100%" stopColor="#14532d" />
        </linearGradient>
        <radialGradient id="glow" cx="50%" cy="0%" r="80%">
          <stop offset="0%" stopColor="#facc15" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#facc15" stopOpacity="0" />
        </radialGradient>
        <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#000" floodOpacity="0.35" />
        </filter>
      </defs>

      <rect x={0} y={0} width={w} height={h} fill="url(#grass)" />
      {/* Mown stripes */}
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={pad} y={pad + i * ch} width={w - pad * 2} height={ch} fill={i % 2 ? "#ffffff" : "#000000"} opacity={i % 2 ? 0.025 : 0.03} />
      ))}

      {/* Goal glow */}
      <rect x={pad} y={0} width={w - pad * 2} height={pad + 2.5 * ch} fill="url(#glow)" />

      {/* Pitch outline + markings */}
      <rect x={pad} y={pad} width={w - pad * 2} height={h - pad * 2} fill="none" stroke="#dcfce7" strokeWidth={1.6} opacity={0.5} rx={2} />
      <line x1={pad} y1={pad + 6 * ch} x2={w - pad} y2={pad + 6 * ch} stroke="#dcfce7" strokeWidth={0.8} opacity={0.3} />
      <circle cx={w / 2} cy={pad + 6 * ch} r={cw * 0.85} fill="none" stroke="#dcfce7" strokeWidth={0.8} opacity={0.3} />
      <circle cx={w / 2} cy={pad + 6 * ch} r={2} fill="#dcfce7" opacity={0.35} />

      {/* Goal mouth */}
      <rect x={cx(3) - cw * 1.6} y={pad - 4} width={cw * 3.2} height={9} fill="#f8fafc" opacity={0.85} rx={1} />
      {Array.from({ length: 9 }, (_, i) => (
        <line key={i} x1={cx(3) - cw * 1.6 + (i * cw * 3.2) / 8} y1={pad - 4} x2={cx(3) - cw * 1.6 + (i * cw * 3.2) / 8} y2={pad + 5} stroke="#94a3b8" strokeWidth={0.5} opacity={0.7} />
      ))}

      {/* Finishing zone */}
      <rect x={pad + st.zone.minX * cw} y={pad} width={(st.zone.maxX - st.zone.minX + 1) * cw} height={(st.zone.maxY + 1) * ch}
        fill="rgba(250,204,21,0.06)" stroke="#facc15" strokeWidth={1} strokeDasharray="5 4" opacity={0.65} rx={3} />
      <text x={cx(4)} y={pad + (st.zone.maxY + 1) * ch - 5} textAnchor="middle" fontSize={9} fill="#facc15" opacity={0.75} letterSpacing={1}>FINISHING ZONE</text>

      {/* Goal lane buttons */}
      {LANES.map((g) => (
        <g key={g.lane} className={`tm-goal-slot ${shooting ? "is-active" : "is-idle"}`}
          onClick={() => shooting && onShoot(g.lane)}
          role={shooting ? "button" : undefined}
          tabIndex={shooting ? 0 : undefined}
          aria-label={shooting ? `Shoot ${g.lane.toLowerCase()}` : undefined}
          onKeyDown={(e) => { if (shooting && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onShoot(g.lane); } }}>
          <title>{shooting ? `Shoot ${g.lane}` : "Pick SHOOT to aim"}</title>
          <rect x={pad + g.x * cw + 3} y={4} width={cw - 6} height={22} rx={5}
            fill={shooting ? "#facc15" : "#bbf7d0"} opacity={shooting ? 1 : 0.45} stroke={shooting ? "#fde68a" : "none"} strokeWidth={1} />
          <text x={cx(g.x)} y={19} textAnchor="middle" fontSize={11} fontWeight="bold" fill="#052e16">{g.label}</text>
        </g>
      ))}

      {/* Pass lane previews */}
      {validPass.map((a) => (
        <line key={`pl-${a.id}`} x1={cx(carrier.x)} y1={cy(carrier.y)} x2={cx(a.x)} y2={cy(a.y)} stroke="#4ade80" strokeWidth={1.2} strokeDasharray="4 4" opacity={0.5} />
      ))}

      {/* Valid run cells */}
      {validCells.map((p) => (
        <circle key={`${p.x},${p.y}`} className="tm-cell" cx={cx(p.x)} cy={cy(p.y)} r={cw * 0.24}
          role="button" tabIndex={0} aria-label={`Run to column ${p.x + 1}, row ${p.y + 1}`}
          fill="rgba(250,204,21,0.45)" stroke="#facc15" strokeWidth={1.2}
          onClick={() => onPickCell(p)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPickCell(p); } }} />
      ))}

      {/* Defenders */}
      {st.defenders.map((d) => (
        <g key={d.id} transform={`translate(${cx(d.x)},${cy(d.y)})`} filter="url(#soft)">
          <title>{`${d.id} · ${DEF_NAME[d.profile] ?? d.profile}`}</title>
          <rect x={-14} y={-14} width={28} height={28} rx={6} fill={DEF_COLOR[d.profile] ?? "#dc2626"} stroke="#fff" strokeWidth={1.4} />
          <text y={4.5} textAnchor="middle" fontSize={12} fontWeight="bold" fill="#fff">{DEF_LABEL[d.profile]}</text>
        </g>
      ))}

      {/* Attackers */}
      {st.attackers.map((a) => {
        const isCarrier = a.id === st.carrierId;
        const isRunner = a.id === st.runnerId;
        const isSelected = a.id === selectedId;
        const canPass = validPassIds.has(a.id);
        const canThrough = validThrough.has(a.id);
        const canRun = validRunActors.has(a.id);
        const pulse = canPass || canThrough || canRun;
        return (
          <g key={a.id} transform={`translate(${cx(a.x)},${cy(a.y)})`}
            className={`tm-player${done ? " is-done" : ""}`} onClick={() => !done && onPickAttacker(a.id)}
            role={done ? undefined : "button"} tabIndex={done ? undefined : 0}
            aria-label={`${a.tag}${isCarrier ? ", on the ball" : ""}${a.id === st.initiatorId ? ", passer" : ""}${a.id === st.linkId ? ", receiver" : ""}${isRunner ? ", runner" : ""}`}
            onKeyDown={(e) => { if (!done && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onPickAttacker(a.id); } }}
            filter="url(#soft)">
            <title>{`${a.tag}${isCarrier ? " · on the ball" : ""}${a.id === st.initiatorId ? " · passer" : ""}${a.id === st.linkId ? " · receiver" : ""}${isRunner ? " · runner" : ""}`}</title>
            {pulse && <circle r={21} fill="rgba(74,222,128,0.18)" stroke="#4ade80" strokeWidth={1.2} strokeDasharray="3 3" />}
            {isSelected && <circle r={19} fill="none" stroke="#facc15" strokeWidth={2} strokeDasharray="4 3" />}
            <circle className="tm-player-body" r={14.5}
              fill={isCarrier ? "#0284c7" : isRunner ? "#7c3aed" : "#2563eb"}
              stroke={isSelected ? "#facc15" : pulse ? "#4ade80" : "#fff"}
              strokeWidth={isSelected ? 3 : pulse ? 2 : 1.5} />
            <text y={4} textAnchor="middle" fontSize={11} fontWeight="bold" fill="#fff">{a.tag}</text>
            {isCarrier && <text y={-19} textAnchor="middle" fontSize={11} fill="#facc15">⚽</text>}
            {isRunner && st.runDone && <text y={-19} textAnchor="middle" fontSize={8} fontWeight="bold" fill="#c4b5fd">RUN</text>}
          </g>
        );
      })}

      {/* Goal celebration */}
      {st.phase === "GOAL" && (
        <g>
          <rect x={0} y={h / 2 - 44} width={w} height={88} fill="#052e16" opacity={0.72} />
          <text x={w / 2} y={h / 2 + 4} textAnchor="middle" fontSize={44}>⚽</text>
          <text x={w / 2} y={h / 2 + 38} textAnchor="middle" fontSize={18} fontWeight="bold" fill="#4ade80" letterSpacing={2}>GOAL!</text>
        </g>
      )}
    </svg>
  );
}
