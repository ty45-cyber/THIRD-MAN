import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { applyAction, initState, replayLog } from "../shared/engine.js";
import { calcScore } from "../shared/daily.js";
import type { Action, GameState, Lane, Pos, ScenarioPublic } from "../shared/types.js";
import { Pitch } from "./Pitch.js";
import { Tutorial } from "./Tutorial.js";

type Mode = "PASS" | "RUN" | "THROUGH_BALL" | "SHOOT";
type Tone = "info" | "error" | "success";
interface Hint { tone: Tone; icon: string; text: string; }
interface BoardRow { userId?: string; username: string; score: number; actions: number; elapsed?: number; }

const TERMINAL = ["GOAL", "TURNOVER", "SAVED", "OUT_OF_ACTIONS"];
const MODES: { id: Mode; label: string; icon: string }[] = [
  { id: "PASS", label: "PASS", icon: "⚽" },
  { id: "RUN", label: "RUN", icon: "🏃" },
  { id: "THROUGH_BALL", label: "THROUGH", icon: "🎯" },
  { id: "SHOOT", label: "SHOOT", icon: "🥅" },
];

const isDone = (st: GameState) => TERMINAL.includes(st.phase);

const phaseTitle: Record<string, string> = {
  GOAL: "GOAL!",
  TURNOVER: "Possession lost",
  SAVED: "Shot saved",
  OUT_OF_ACTIONS: "Out of moves",
};

function getActiveMode(st: GameState): Mode {
  if (!st.initiatorId) return "PASS";
  if (!st.runDone) return "RUN";
  if (!st.throughDone) return "THROUGH_BALL";
  return "SHOOT";
}

function getHint(st: GameState, mode: Mode, sel?: string): Hint {
  if (st.phase === "GOAL") return { tone: "success", icon: "⚽", text: "Goal! Check your score below." };
  if (st.phase === "TURNOVER") return { tone: "error", icon: "❌", text: `${st.reason}. Reset and try a different angle.` };
  if (st.phase === "SAVED") return { tone: "error", icon: "🧤", text: `${st.reason}. Reset and try a different angle.` };
  if (st.phase === "OUT_OF_ACTIONS") return { tone: "error", icon: "⏱", text: "Out of moves. Reset and try again." };
  if (!st.initiatorId) return { tone: "info", icon: "①", text: "Tap PASS, then tap a teammate to start the combination." };
  if (!st.runDone) {
    if (mode !== "RUN") return { tone: "info", icon: "②", text: "Switch to RUN and send the third attacker into space." };
    if (!sel) return { tone: "info", icon: "②", text: "Tap the third attacker (not the passer or receiver)." };
    return { tone: "info", icon: "②", text: "Now tap a glowing yellow dot to move them forward (max 3 cells)." };
  }
  if (!st.throughDone) return { tone: "info", icon: "③", text: "Tap THROUGH to slip the runner in behind the defence." };
  return { tone: "info", icon: "④", text: "Tap SHOOT, then pick L, C or R above the goal." };
}

function actionChip(a: Action): string {
  if (a.type === "PASS") return `Pass ${a.targetId}`;
  if (a.type === "RUN") return `Run ${a.actorId}`;
  if (a.type === "THROUGH_BALL") return "Through";
  return `Shoot ${a.lane[0]}`;
}

const CONFETTI_COLORS = ["#4ade80", "#facc15", "#38bdf8", "#f472b6", "#fb923c"];
const CONFETTI = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  return {
    dx: `${Math.round(Math.cos(angle) * (55 + (i % 4) * 24))}px`,
    dy: `${Math.round(-Math.abs(Math.sin(angle)) * 80 - 26 - (i % 3) * 16)}px`,
    rot: `${(i * 53) % 360}deg`,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    delay: `${(i % 6) * 0.035}s`,
  };
});

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(el);
      return ok;
    } catch {
      return false;
    }
  }
}

const readTutorialSeen = () => {
  try { return Boolean(localStorage.getItem("tm_seen")); } catch { return false; }
};

export function App() {
  const [sc, setSc] = useState<ScenarioPublic | null>(null);
  const [dateKey, setDateKey] = useState("");
  const [subreddit, setSubreddit] = useState("");
  const [streak, setStreak] = useState(0);
  const [st, setSt] = useState<GameState | null>(null);
  const [mode, setMode] = useState<Mode>("PASS");
  const [sel, setSel] = useState<string | undefined>();
  const [token, setToken] = useState<string | undefined>();
  const [attempts, setAttempts] = useState<{ remaining: number } | null>(null);
  const [lb, setLb] = useState<BoardRow[]>([]);
  const [me, setMe] = useState<BoardRow | null>(null);
  const [rank, setRank] = useState<number | null>(null);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [showTutorial, setShowTutorial] = useState(() => !readTutorialSeen());
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<Hint | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const started = useRef(false);

  const refreshBoard = useCallback(async () => {
    try {
      const l = await fetch("/api/leaderboard").then((r) => r.json());
      setLb(Array.isArray(l.top) ? l.top : []);
      setMe(l.me ?? null);
      setRank(typeof l.rank === "number" ? l.rank : null);
    } catch { /* keep previous board */ }
  }, []);

  const startAttempt = useCallback(async () => {
    try {
      const s = await fetch("/api/run/start", { method: "POST" }).then((r) => r.json());
      if (s?.token) {
        setToken(s.token);
        setAttempts({ remaining: typeof s.remaining === "number" ? s.remaining : 0 });
      } else if (s?.error === "ATTEMPTS_EXHAUSTED") {
        setToken(undefined);
        setAttempts({ remaining: 0 });
      } else {
        setToken(undefined);
        setAttempts(null);
      }
    } catch {
      setToken(undefined);
      setAttempts(null);
    }
  }, []);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const d = await fetch("/api/daily").then((r) => r.json());
      setDateKey(d.dateKey);
      setSc(d.scenario);
      setSubreddit(d.subreddit ?? "");
      setStreak(d.streak ?? 0);
      setSt(initState(d.scenario, d.dateKey));
      setMode("PASS");
      setSel(undefined);
      setFinalScore(null);
      setNotice(null);
      setSubmitted(false);
      await startAttempt();
      await refreshBoard();
    } catch {
      setLoadError(true);
    }
  }, [startAttempt, refreshBoard]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void load();
  }, [load]);

  const eligibleRunnerIds = st ? st.attackers.filter((a) => a.id !== st.initiatorId && a.id !== st.linkId).map((a) => a.id) : [];

  const commit = async (act: Action) => {
    if (!st || !sc || busy || isDone(st)) return;
    const next = applyAction(st, act);
    if (next.log.length === st.log.length) {
      setNotice({ tone: "error", icon: "🚫", text: next.reason || "That move isn't allowed." });
      return;
    }
    setSt(next);
    setNotice(null);
    setSel(undefined);
    const nextMode = getActiveMode(next);
    setMode(nextMode);
    if (nextMode === "RUN") {
      const eligible = next.attackers.filter((a) => a.id !== next.initiatorId && a.id !== next.linkId);
      if (eligible.length === 1) setSel(eligible[0].id);
    }
    if (isDone(next) && !submitted) {
      setSubmitted(true);
      if (token) {
        setBusy(true);
        try {
          const res = await fetch("/api/run/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token, log: next.log }),
          }).then((r) => r.json());
          if (typeof res.score === "number") setFinalScore(res.score);
          else setNotice({ tone: "error", icon: "⚠️", text: res.error === "ATTEMPTS_EXHAUSTED" ? "No ranked attempts left today." : "Couldn't save the score, but the result still counts here." });
        } catch {
          setNotice({ tone: "error", icon: "⚠️", text: "Couldn't reach the server. Your result is shown locally." });
        } finally {
          setBusy(false);
        }
        await refreshBoard();
      } else {
        setFinalScore(calcScore(next.phase === "GOAL", next.actionsUsed, sc.par));
      }
    }
  };

  const reset = () => {
    if (!sc) return;
    setSt(initState(sc, dateKey));
    setMode("PASS");
    setSel(undefined);
    setFinalScore(null);
    setNotice(null);
    if (submitted) {
      setSubmitted(false);
      void startAttempt();
    }
  };

  const undo = () => {
    if (!st || !sc || submitted || isDone(st) || st.log.length === 0) return;
    const prev = replayLog(sc, dateKey, st.log.slice(0, -1));
    setSt(prev);
    setMode(getActiveMode(prev));
    setSel(undefined);
    setNotice(null);
  };

  const pickMode = (m: Mode) => {
    setMode(m);
    setSel(undefined);
    setNotice(null);
  };

  const onPickAttacker = (id: string) => {
    if (!st) return;
    if (mode === "PASS") void commit({ type: "PASS", targetId: id });
    else if (mode === "THROUGH_BALL") void commit({ type: "THROUGH_BALL", targetId: id });
    else if (mode === "RUN") {
      if (!eligibleRunnerIds.includes(id)) {
        setNotice({ tone: "error", icon: "🚫", text: "Pick a third attacker, not the passer or receiver." });
        return;
      }
      setSel(id);
      setNotice(null);
    }
  };

  const onPickCell = (to: Pos) => { if (sel) void commit({ type: "RUN", actorId: sel, to }); };
  const onShoot = (lane: Lane) => void commit({ type: "SHOOT", lane });

  const doneTutorial = () => {
    try { localStorage.setItem("tm_seen", "1"); } catch { /* ignore */ }
    setShowTutorial(false);
  };

  const share = async () => {
    if (!st) return;
    const result = st.phase === "GOAL" ? `⚽ GOAL! ${finalScore ?? ""} pts · ${st.actionsUsed} moves` : "No goal today 😅";
    const where = subreddit ? `reddit.com/r/${subreddit}` : "Reddit";
    const ok = await copyText(`THIRD MAN — ${dateKey}\n${result}\nPlay at ${where}`);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      setNotice({ tone: "error", icon: "⚠️", text: "Couldn't copy to clipboard on this device." });
    }
  };

  // Keyboard shortcuts: 1-4 switch mode, U undo, Esc clears selection.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key >= "1" && e.key <= "4") pickMode(MODES[Number(e.key) - 1].id);
      else if (e.key.toLowerCase() === "u") undo();
      else if (e.key === "Escape") setSel(undefined);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (loadError) {
    return (
      <main className="tm-screen">
        <div className="tm-error">
          <div style={{ fontSize: 34 }}>📡</div>
          <strong style={{ fontSize: 16 }}>Can't reach the pitch</strong>
          <p>The game server didn't respond. If you're outside Reddit, open the post inside Reddit and try again.</p>
          <button className="tm-btn tm-btn-primary" onClick={() => void load()}>Retry</button>
        </div>
      </main>
    );
  }

  if (!st || !sc) {
    return (
      <main className="tm-screen">
        <div className="tm-loading"><div className="tm-ball" /><span>Loading THIRD MAN…</span></div>
      </main>
    );
  }

  const hint = notice ?? getHint(st, mode, sel);
  const done = isDone(st);
  const activeMode = getActiveMode(st);
  const steps = [Boolean(st.initiatorId), st.runDone, st.throughDone, st.phase === "GOAL"];
  const activeStep = steps.findIndex((s) => !s);
  const inTop = lb.slice(0, 5).some((r) => me && r.username === me.username);

  return (
    <main className="tm-app">
      {showTutorial && <Tutorial onDone={doneTutorial} />}

      <header className="tm-header">
        <div className="tm-brand">
          <span className="tm-logo">THIRD MAN</span>
          <span className="tm-date">{dateKey} · Par {sc.par}{streak > 0 ? ` · 🔥 ${streak}` : ""}</span>
        </div>
        <button className="tm-icon-btn" aria-label="How to play" onClick={() => setShowTutorial(true)}>?</button>
      </header>

      <div className="tm-scenario">
        <div className="tm-title-row">
          <span className="tm-title">{sc.title}</span>
          <span className="tm-badge" data-diff={sc.difficulty}>{sc.difficulty}</span>
        </div>
        <p className="tm-prompt">{sc.prompt}</p>
      </div>

      <div className="tm-hint" data-tone={hint.tone} role="status" aria-live="polite">
        <span className="tm-hint-icon">{hint.icon}</span>
        <span>{hint.text}</span>
        <span className="tm-steps" aria-hidden="true">
          {steps.map((s, i) => (
            <span key={i} className="tm-step-dot" data-state={s ? "done" : i === activeStep ? "active" : "todo"} />
          ))}
        </span>
      </div>

      {done && (
        <div className="tm-result" data-win={st.phase === "GOAL"}>
          {st.phase === "GOAL" && (
            <div className="tm-confetti" aria-hidden="true">
              {CONFETTI.map((c, i) => (
                <span key={i} style={{ "--dx": c.dx, "--dy": c.dy, "--rot": c.rot, background: c.color, animationDelay: c.delay } as CSSProperties} />
              ))}
            </div>
          )}
          <div className="tm-result-emoji">{st.phase === "GOAL" ? "⚽" : st.phase === "SAVED" ? "🧤" : st.phase === "OUT_OF_ACTIONS" ? "⏱" : "❌"}</div>
          <div className="tm-result-title">{st.phase === "GOAL" ? `GOAL! ${finalScore ?? "…"} pts` : phaseTitle[st.phase] ?? st.phase}</div>
          <div className="tm-result-sub">
            {st.actionsUsed} moves · Par {sc.par}
            {rank ? ` · Rank #${rank} today` : ""}
            {done && st.phase !== "GOAL" && st.reason ? ` · ${st.reason}` : ""}
          </div>
          <div className="tm-result-actions">
            <button className="tm-btn tm-btn-ghost" onClick={() => setShowTutorial(true)}>How to play</button>
            <button className="tm-btn tm-btn-ghost" onClick={share}>{copied ? "Copied ✓" : "Share 📋"}</button>
            <button className="tm-btn tm-btn-primary" onClick={reset}>
              {attempts && attempts.remaining === 0 ? "Practice again" : "Try again"}
            </button>
          </div>
        </div>
      )}

      <div className="tm-pitch-wrap">
        <Pitch state={st} selectedId={sel} mode={mode} onPickAttacker={onPickAttacker} onPickCell={onPickCell} onShoot={onShoot} />
      </div>

      {!done && (
        <>
          <div className="tm-actions">
            {MODES.map((m) => (
              <button key={m.id} className="tm-action" data-active={mode === m.id} data-suggested={activeMode === m.id}
                aria-pressed={mode === m.id} onClick={() => pickMode(m.id)}>
                <span className="tm-action-icon" aria-hidden="true">{m.icon}</span>
                <span>{m.label}</span>
              </button>
            ))}
            <div className="tm-util">
              <button onClick={undo} disabled={st.log.length === 0 || submitted} aria-label="Undo last move">↩ Undo</button>
              <button onClick={reset} aria-label="Reset attempt">⟳ Reset</button>
            </div>
          </div>

          <div className="tm-meta">
            <span>Actions <strong>{st.actionsUsed}</strong> / {st.budget}</span>
            <span>{attempts ? (attempts.remaining > 0 ? `${attempts.remaining} ranked ${attempts.remaining === 1 ? "attempt" : "attempts"} left` : "Practice mode") : "Practice mode"}</span>
          </div>

          {st.log.length > 0 && (
            <div className="tm-trail" aria-label="Move history">
              {st.log.map((a, i) => (
                <span key={i} style={{ display: "contents" }}>
                  {i > 0 && <span className="tm-chip-arrow">›</span>}
                  <span className="tm-chip">{actionChip(a)}</span>
                </span>
              ))}
            </div>
          )}
        </>
      )}

      <section className="tm-board" aria-label="Today's leaderboard">
        <div className="tm-board-head">
          <span>🏆 Daily Top</span>
          <span>UTC reset · 3 attempts</span>
        </div>
        {lb.length ? lb.slice(0, 5).map((r, i) => (
          <div key={`${r.username}-${i}`} className={`tm-board-row${me && r.username === me.username ? " is-me" : ""}`}>
            <span className="tm-rank">{i + 1}</span>
            <span className="tm-board-name">{r.username}</span>
            <span className="tm-board-score">{r.score}</span>
            <span className="tm-board-detail">{r.actions} mv</span>
          </div>
        )) : <div className="tm-empty">No ranked scores yet today — be the first!</div>}
        {me && !inTop && (
          <div className="tm-board-row is-me">
            <span className="tm-rank">{rank ?? "–"}</span>
            <span className="tm-board-name">{me.username} (you)</span>
            <span className="tm-board-score">{me.score}</span>
            <span className="tm-board-detail">{me.actions} mv</span>
          </div>
        )}
      </section>

      <div className="tm-foot">THIRD MAN · Break the line · {subreddit ? `r/${subreddit}` : "Reddit"}</div>
    </main>
  );
}
