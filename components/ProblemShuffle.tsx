"use client";

import { useEffect, useState } from "react";

/**
 * Hero illustration: a stack of three worked problems drawn from a larger
 * bank. The front card writes out its solution one step at a time, then
 * goes back into the bank and a random problem joins the back of the stack.
 */

type Problem = {
  topic: string;
  level: string;
  prompt: string;
  steps: string[];
  answer: string;
  figure?: "triangle" | "line";
};

const PROBLEMS: Problem[] = [
  {
    topic: "Precalculus",
    level: "Logarithms",
    prompt: "Solve:  log₂(x) + log₂(x − 2) = 3",
    steps: ["log₂(x(x − 2)) = 3", "x² − 2x − 8 = 0", "(x − 4)(x + 2) = 0;  need x > 2"],
    answer: "x = 4",
  },
  {
    topic: "Precalculus",
    level: "Right triangles",
    prompt: "Find the missing side c.",
    steps: ["a² + b² = c²", "3² + 4² = c²", "9 + 16 = 25 = c²"],
    answer: "c = 5",
    figure: "triangle",
  },
  {
    topic: "Calculus I",
    level: "Limits",
    prompt: "Evaluate:  lim x→0  sin(3x) / x",
    steps: ["Rewrite: 3 · sin(3x) / (3x)", "lim u→0  sin(u) / u = 1", "3 · 1"],
    answer: "= 3",
  },
  {
    topic: "Calculus I",
    level: "Derivatives",
    prompt: "Differentiate:  x² · sin x",
    steps: ["Product rule: (fg)′ = f′g + fg′", "f = x², f′ = 2x;  g = sin x, g′ = cos x"],
    answer: "= 2x sin x + x² cos x",
  },
  {
    topic: "Calculus I",
    level: "Tangent lines",
    prompt: "Tangent to y = x² at x = 1",
    steps: ["y′ = 2x, so slope m = 2", "Point: (1, 1)", "y − 1 = 2(x − 1)"],
    answer: "y = 2x − 1",
    figure: "line",
  },
  {
    topic: "Calculus II",
    level: "Integration",
    prompt: "Integrate:  ∫ x eˣ dx",
    steps: ["By parts: u = x, dv = eˣ dx", "du = dx,  v = eˣ", "x eˣ − ∫ eˣ dx"],
    answer: "= eˣ(x − 1) + C",
  },
  {
    topic: "Calculus II",
    level: "Series",
    prompt: "Sum:  Σ (n = 0 to ∞)  (1/3)ⁿ",
    steps: ["Geometric, r = 1/3, |r| < 1", "Sum = 1 / (1 − r)", "1 / (2/3)"],
    answer: "= 3/2",
  },
  {
    topic: "Multivariable",
    level: "Partial derivatives",
    prompt: "∂f/∂y  for  f(x, y) = x²y + y³",
    steps: ["Treat x as a constant", "x² · 1 + 3y²"],
    answer: "= x² + 3y²",
  },
  {
    topic: "Linear Algebra",
    level: "Determinants",
    prompt: "det of  [ 2  1 ; 5  3 ]",
    steps: ["det = ad − bc", "(2)(3) − (1)(5)", "6 − 5"],
    answer: "= 1",
  },
  {
    topic: "Linear Algebra",
    level: "Eigenvalues",
    prompt: "Eigenvalues of  [ 2  0 ; 0  5 ]",
    steps: ["det(A − λI) = 0", "(2 − λ)(5 − λ) = 0"],
    answer: "λ = 2, 5",
  },
  {
    topic: "Differential Eq.",
    level: "First order",
    prompt: "Solve:  y′ = 3y,  y(0) = 2",
    steps: ["Separate: dy / y = 3 dt", "ln|y| = 3t + C", "y = Ce³ᵗ, and y(0) = 2 gives C = 2"],
    answer: "y = 2e³ᵗ",
  },
  {
    topic: "Discrete Math",
    level: "Pigeonhole principle",
    prompt: "13 people: must two share a birth month?",
    steps: ["Boxes: 12 months", "Pigeons: 13 people", "13 > 12, so some month gets 2"],
    answer: "Yes, always",
  },
  {
    topic: "Discrete Math",
    level: "Counting",
    prompt: "Ways to choose 2 of 5 people",
    steps: ["C(n, k) = n! / (k!(n − k)!)", "5! / (2! · 3!)", "120 / 12"],
    answer: "= 10",
  },
];

const VISIBLE = 3;
const CARD_MS = 5200;

/** Moves the front problem back into the bank and draws a new one at random. */
function advance(queue: number[]): number[] {
  const [front, ...rest] = queue;
  const offDeck = rest.length - (VISIBLE - 1);
  const pick = VISIBLE - 1 + Math.floor(Math.random() * Math.max(offDeck, 1));
  const next = [...rest];
  const [drawn] = next.splice(pick, 1);
  next.splice(VISIBLE - 1, 0, drawn);
  next.push(front);
  return next;
}

function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function ProblemShuffle() {
  // Fixed order on the server, shuffled once the page loads.
  const [queue, setQueue] = useState(() => PROBLEMS.map((_, i) => i));
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setQueue(shuffled(PROBLEMS.length));
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    if (mq.matches) return;
    const t = window.setInterval(() => setQueue(advance), CARD_MS);
    return () => window.clearInterval(t);
  }, []);

  return (
    <div className="hero-art problem-stack" aria-hidden="true">
      <span className="hero-blob hero-blob-teal" />
      <span className="hero-blob hero-blob-brass" />
      {PROBLEMS.map((p, i) => {
        const pos = Math.min(queue.indexOf(i), VISIBLE);
        return (
          <div
            key={p.prompt}
            className={`problem-card pos-${pos}${pos === 0 ? " is-front" : ""}${reduced ? " still" : ""}`}
          >
            <div className="problem-head">
              <span className="problem-topic">{p.topic}</span>
              <span className="problem-count">{p.level}</span>
            </div>
            <p className="problem-prompt">{p.prompt}</p>
            <div className="problem-body">
              <ol className="problem-steps">
                {p.steps.map((s, k) => (
                  <li key={s} style={{ animationDelay: `${400 + k * 700}ms` }}>
                    {s}
                  </li>
                ))}
                <li className="problem-answer" style={{ animationDelay: `${400 + p.steps.length * 700}ms` }}>
                  {p.answer}
                </li>
              </ol>
              {p.figure === "triangle" && (
                <svg className="problem-figure" viewBox="0 0 100 80">
                  <path d="M12 68 H72 V20 Z" fill="rgba(62,108,112,0.12)" stroke="#1D2733" strokeWidth="2" />
                  <path d="M64 68 V60 H72" fill="none" stroke="#1D2733" strokeWidth="1.4" />
                  <text x="38" y="78" fontSize="10">a = 4</text>
                  <text x="76" y="48" fontSize="10">b = 3</text>
                  <text x="22" y="38" fontSize="10" fill="#A9762E">c</text>
                </svg>
              )}
              {p.figure === "line" && (
                <svg className="problem-figure" viewBox="0 0 100 80">
                  <g stroke="#E3DCCB">
                    {[20, 40, 60, 80].map((v) => (
                      <line key={`x${v}`} x1={v} x2={v} y1="4" y2="72" />
                    ))}
                    {[16, 32, 48, 64].map((v) => (
                      <line key={`y${v}`} y1={v} y2={v} x1="4" x2="96" />
                    ))}
                  </g>
                  <path d="M4 72 H96 M30 76 V4" stroke="#52616F" strokeWidth="1.4" fill="none" />
                  <polyline points="5.0 57.0 7.5 59.9 10.0 62.4 12.5 64.7 15.0 66.6 17.5 68.2 20.0 69.6 22.5 70.7 25.0 71.4 27.5 71.8 30.0 72.0 32.5 71.8 35.0 71.4 37.5 70.7 40.0 69.6 42.5 68.2 45.0 66.6 47.5 64.7 50.0 62.4 52.5 59.9 55.0 57.0 57.5 53.8 60.0 50.4 62.5 46.6 65.0 42.6 67.5 38.2 70.0 33.6 72.5 28.6 75.0 23.4 77.5 17.9 80.0 12.0" fill="none" stroke="#3E6C70" strokeWidth="2.4" />
                  <path d="M42.5 72 L80 27" stroke="#A9762E" strokeWidth="2" />
                  <circle cx="55" cy="57" r="3.5" fill="#A9762E" />
                </svg>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
