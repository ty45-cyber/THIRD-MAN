import { useState } from "react";

const STEPS = [
  {
    icon: "⚽",
    title: "PASS — Set the trap",
    body: "Tap a teammate to pass. You become the passer and they become the receiver. The presser chases the ball, so the pass drags a defender out of shape.",
    hint: "Select PASS, then tap a glowing teammate on the pitch.",
  },
  {
    icon: "🏃",
    title: "RUN — Send the third man",
    body: "Pick a third attacker (not the passer or receiver) and move them into space. They must go forward within 3 cells. This run is the heart of the puzzle.",
    hint: "Select RUN, tap the attacker, then tap a glowing yellow dot.",
  },
  {
    icon: "🎯",
    title: "THROUGH BALL — Break the line",
    body: "Slip the ball to your runner. They must be past the defensive line, and no defender may sit exactly in the passing corridor, or it gets cut out.",
    hint: "Select THROUGH, then tap your runner.",
  },
  {
    icon: "🥅",
    title: "SHOOT — Finish it",
    body: "Your runner is in the box. Pick LEFT, CENTER or RIGHT. Dodge the keeper's lane and any defender blocking the shot. Goal = up to 1,000 pts, fewer moves = higher score.",
    hint: "Select SHOOT, then tap L, C or R above the goal.",
  },
];

interface Props { onDone: () => void; }

export function Tutorial({ onDone }: Props) {
  const [step, setStep] = useState(0);
  const s = STEPS[step];
  const last = step === STEPS.length - 1;
  return (
    <div className="tm-tut-overlay" role="dialog" aria-modal="true" aria-label="How to play">
      <div className="tm-tut-card">
        <div className="tm-tut-kicker">HOW TO PLAY · {step + 1} / {STEPS.length}</div>
        <div className="tm-tut-icon" aria-hidden="true">{s.icon}</div>
        <h2 className="tm-tut-title">{s.title}</h2>
        <p className="tm-tut-body">{s.body}</p>
        <div className="tm-tut-hint">👉 {s.hint}</div>
        <div className="tm-tut-foot">
          <div className="tm-tut-dots" aria-hidden="true">
            {STEPS.map((_, i) => <span key={i} data-on={i === step} />)}
          </div>
          <div className="tm-tut-btns">
            {step > 0 && <button className="tm-tut-btn ghost" onClick={() => setStep(step - 1)}>Back</button>}
            {last
              ? <button className="tm-tut-btn solid" onClick={onDone}>Play ⚽</button>
              : <button className="tm-tut-btn solid" onClick={() => setStep(step + 1)}>Next →</button>}
          </div>
        </div>
        <button className="tm-tut-skip" onClick={onDone}>Skip tutorial</button>
      </div>
    </div>
  );
}
