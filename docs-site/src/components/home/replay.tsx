"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { asset } from "@/lib/shared";
import { session } from "./session";

/* ------------------------------------------------------------------ */
/* The hero: a replay of the recorded M8 bolt session. Commands and    */
/* output are the real transcripts (session.ts); the step labels are   */
/* ours. Frames are Fusion viewport captures from the same camera.     */
/* ------------------------------------------------------------------ */

type Cmd = {
  cmd: string;
  out: string;
  /** Capture to show once this command's output is printed. */
  frame?: number;
  /** Timeline items that exist once this command's output is printed. */
  built?: number;
};

type Step = { label: string; cmds: Cmd[] };

const frames = [
  {
    file: "/session/frame-0.webp",
    alt: "Fusion's viewport with an empty new design",
  },
  {
    file: "/session/frame-1.webp",
    alt: "Fusion's viewport: the hexagonal head of the bolt on the grid",
  },
  {
    file: "/session/frame-2.webp",
    alt: "Fusion's viewport: the 8 mm shank standing on the hex head",
  },
  {
    file: "/session/frame-3.webp",
    alt: "Fusion's viewport: the shank with a chamfer on its tip",
  },
  {
    file: "/session/frame-4.webp",
    alt: "Fusion's viewport: the bolt with a modelled M8 thread on the shank",
  },
  {
    file: "/session/bolt-iso.webp",
    alt: "The finished M8 bolt, saved with fusionctl screenshot --view iso",
  },
] as const;

const s = session;

const steps: Step[] = [
  {
    label: "connect",
    cmds: [s["01-ping"], { ...s["02-new"], frame: 0, built: 0 }],
  },
  { label: "parameters", cmds: [s["03-params"]] },
  {
    label: "head",
    cmds: [{ ...s["04-head"], frame: 1, built: 2 }, s["04b-bodies"]],
  },
  {
    label: "shank",
    cmds: [{ ...s["05-shank"], frame: 2, built: 5 }, s["05b-bodies"]],
  },
  { label: "tip chamfer", cmds: [{ ...s["06-tip"], frame: 3, built: 6 }] },
  { label: "thread", cmds: [{ ...s["07-thread"], frame: 4, built: 7 }] },
  { label: "check", cmds: [s["08-timeline"], s["09-bodies"]] },
  {
    label: "export",
    cmds: [{ ...s["10-shot"], frame: 5 }, s["11-export"], s["12-step"]],
  },
];

const last = steps.length - 1;

/** Where the replay is: which command of which step, how much of it is typed. */
type Pos = { step: number; cmd: number; chars: number; out: boolean };

const start: Pos = { step: 0, cmd: 0, chars: 0, out: false };

function stepDone(step: number): Pos {
  const cmds = steps[step]?.cmds ?? [];
  const c = cmds.length - 1;
  return { step, cmd: c, chars: cmds[c]?.cmd.length ?? 0, out: true };
}

const end = stepDone(last);

function isDone(p: Pos) {
  const cmds = steps[p.step]?.cmds ?? [];
  return p.cmd === cmds.length - 1 && p.out;
}

/** Every command whose output has been printed at `p`, in order. */
function printed(p: Pos): Cmd[] {
  const list: Cmd[] = [];
  for (let i = 0; i <= p.step; i++) {
    const cmds = steps[i]?.cmds ?? [];
    for (let j = 0; j < cmds.length; j++) {
      const c = cmds[j];
      if (!c) continue;
      if (i < p.step || j < p.cmd || (j === p.cmd && p.out)) list.push(c);
    }
  }
  return list;
}

function frameAt(p: Pos) {
  let f = -1;
  for (const c of printed(p)) if (c.frame !== undefined) f = c.frame;
  return f;
}

function builtAt(p: Pos) {
  let b = 0;
  for (const c of printed(p)) if (c.built !== undefined) b = c.built;
  return b;
}

/** The next position and how long to wait before it. */
function advance(p: Pos): [Pos, number] {
  const cmds = steps[p.step]?.cmds ?? [];
  const c = cmds[p.cmd];
  if (!c) return [start, 400];
  if (p.chars < c.cmd.length) {
    // Typing: a little uneven, like a person or an agent pasting in bursts.
    const ch = c.cmd.charCodeAt(p.chars);
    return [{ ...p, chars: p.chars + 1 }, 18 + (ch % 4) * 7];
  }
  if (!p.out) return [{ ...p, out: true }, 380];
  if (p.cmd < cmds.length - 1) {
    const lines = c.out.split("\n").length;
    return [
      { step: p.step, cmd: p.cmd + 1, chars: 0, out: false },
      Math.min(700 + lines * 160, 2200),
    ];
  }
  if (p.step < last) return [{ ...start, step: p.step + 1 }, 2300];
  return [start, 5200];
}

/* The hero card's timeline stripe follows the replay through this. */

const BuiltContext = createContext<(n: number | undefined) => void>(() => {});

export function HeroShell({
  children,
  labelledBy,
}: {
  children: ReactNode;
  labelledBy: string;
}) {
  const [built, setBuilt] = useState<number | undefined>(undefined);
  return (
    <BuiltContext.Provider value={setBuilt}>
      <section
        className="fc-hero"
        aria-labelledby={labelledBy}
        data-built={built}
      >
        {children}
      </section>
    </BuiltContext.Provider>
  );
}

export function SessionReplay() {
  // The server renders the finished session, so the page reads in full without script.
  const [pos, setPos] = useState<Pos>(end);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<HTMLPreElement>(null);
  const setBuilt = useContext(BuiltContext);

  // Motion allowed: start from the empty terminal and play. Reduced: stay on the
  // finished session and let the visitor step through it.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      setReduced(true);
      return;
    }
    setPos(start);
    setPlaying(true);
  }, []);

  // Only run while on screen and while the tab is visible.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let onScreen = true;
    const update = () => setVisible(onScreen && !document.hidden);
    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e?.isIntersecting ?? true;
        update();
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  // The clock.
  useEffect(() => {
    if (!playing || !visible) return;
    let next: Pos;
    let wait: number;
    if (reduced) {
      // Reduced motion, played on request: whole steps, no typing.
      next = pos.step < last ? stepDone(pos.step + 1) : stepDone(0);
      wait = 3600;
    } else {
      [next, wait] = advance(pos);
    }
    const t = window.setTimeout(() => setPos(next), wait);
    return () => window.clearTimeout(t);
  }, [pos, playing, visible, reduced]);

  const built = builtAt(pos);
  useEffect(() => {
    setBuilt(built);
  }, [built, setBuilt]);
  useEffect(() => () => setBuilt(undefined), [setBuilt]);

  // Keep the newest line in view, inside the terminal only.
  const logKey = `${pos.step}.${pos.cmd}.${pos.chars}.${pos.out}`;
  useEffect(() => {
    const el = termRef.current;
    if (el && logKey) el.scrollTop = el.scrollHeight;
  }, [logKey]);

  const go = useCallback((step: number) => {
    const i = Math.max(0, Math.min(last, step));
    setPlaying(false);
    setPos(stepDone(i));
  }, []);

  const toggle = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    // Resume: a finished step moves on to the next one.
    if (isDone(pos)) {
      if (reduced)
        setPos(pos.step < last ? stepDone(pos.step + 1) : stepDone(0));
      else setPos(pos.step < last ? { ...start, step: pos.step + 1 } : start);
    }
    setPlaying(true);
  };

  // Arrow keys, Home and End step the replay while focus is on its controls.
  const stepRef = useRef(pos.step);
  stepRef.current = pos.step;
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLPreElement) return; // let the terminal scroll
      const now = stepRef.current;
      if (e.key === "ArrowRight") go(now + 1);
      else if (e.key === "ArrowLeft") go(now - 1);
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(last);
      else return;
      e.preventDefault();
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [go]);

  const frame = frameAt(pos);
  const current = steps[pos.step] ?? steps[0];
  const cmds = current?.cmds ?? [];
  const progress = isDone(pos)
    ? 1
    : (pos.cmd +
        (pos.out ? 1 : (pos.chars / (cmds[pos.cmd]?.cmd.length || 1)) * 0.9)) /
      cmds.length;

  // The terminal: every command so far, the current one as typed.
  const log: ReactNode[] = [];
  for (let i = 0; i <= pos.step; i++) {
    const list = steps[i]?.cmds ?? [];
    for (let j = 0; j < list.length; j++) {
      const c = list[j];
      if (!c) continue;
      const before = i < pos.step || j < pos.cmd;
      if (!before && j > pos.cmd) break;
      const typed = before ? c.cmd : c.cmd.slice(0, pos.chars);
      const out = before || (j === pos.cmd && pos.out);
      log.push(
        <span key={`${i}.${j}`}>
          <span className="fc-prompt">$ </span>
          {typed}
          {!out ? <span className="fc-caret" aria-hidden="true" /> : null}
          {"\n"}
          {out ? `${c.out}\n` : null}
        </span>,
      );
    }
  }
  if (isDone(pos)) {
    log.push(
      <span key="idle" aria-hidden="true">
        <span className="fc-prompt">$ </span>
        <span className="fc-caret" />
      </span>,
    );
  }

  return (
    <section
      className="fc-replay"
      ref={rootRef}
      aria-label="Replay of a recorded session: an agent builds an M8 bolt with fusionctl"
      data-playing={playing ? "" : undefined}
    >
      <div className="fc-crook">
        <div className="fc-rp-head">
          <p className="fc-rp-step" aria-live={playing ? "off" : "polite"}>
            {current?.label}
          </p>
          <div className="fc-rp-controls">
            <button
              type="button"
              className="fc-rp-btn"
              onClick={() => go(pos.step - 1)}
              disabled={pos.step === 0}
              aria-label="Previous step"
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <button
              type="button"
              className="fc-rp-btn fc-rp-play"
              onClick={toggle}
              aria-label={playing ? "Pause the replay" : "Play the replay"}
            >
              {playing ? (
                <Pause aria-hidden="true" />
              ) : (
                <Play aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="fc-rp-btn"
              onClick={() => go(pos.step + 1)}
              disabled={pos.step === last}
              aria-label="Next step"
            >
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
        </div>

        <ol className="fc-rp-steps" aria-label="Steps of the session">
          {steps.map((st, i) => (
            <li key={st.label}>
              <button
                type="button"
                className={
                  i < pos.step
                    ? "is-done"
                    : i === pos.step
                      ? "is-on"
                      : undefined
                }
                aria-current={i === pos.step ? "step" : undefined}
                onClick={() => go(i)}
                title={st.label}
                style={
                  i === pos.step
                    ? ({ "--p": progress } as CSSProperties)
                    : undefined
                }
              >
                <span className="fc-sr">{st.label}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="fc-rp-view">
          {frames.map((f, i) => (
            // biome-ignore lint/performance/noImgElement: static export, real captures shown as-is
            <img
              key={f.file}
              src={asset(f.file)}
              alt={f.alt}
              width={1200}
              height={900}
              decoding="async"
              fetchPriority={i === 0 || i === 5 ? "high" : "auto"}
              className={
                i === frame ? "is-on" : i < frame ? "is-past" : undefined
              }
              aria-hidden={i === frame ? undefined : true}
            />
          ))}
        </div>

        <div className="fc-rp-term" data-ui>
          <p className="fc-rp-title">
            the agent&apos;s terminal, Fusion 2705.1.30, 18 Oct 2026
          </p>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the output scrolls sideways, so it must be reachable by keyboard */}
          <pre ref={termRef} tabIndex={0}>
            <code>{log}</code>
          </pre>
        </div>
      </div>

      <p className="fc-rp-ask">
        <span>The request:</span> “M8 x 20 hex bolt, modelled thread, ready to
        print.”
      </p>
    </section>
  );
}
