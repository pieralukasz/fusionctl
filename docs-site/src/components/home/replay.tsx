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

/* ------------------------------------------------------------------ */
/* A replay of a recorded fusionctl session. Commands and output are   */
/* the real transcripts (passed in as data, see sessions.ts); step     */
/* labels and phase names are ours. Frames are Fusion viewport         */
/* captures from one fixed camera, shown after the command they        */
/* followed. Used twice on the home page: the bolt in the hero and the */
/* watch further down.                                                 */
/* ------------------------------------------------------------------ */

export type ReplayCmd = {
  cmd: string;
  out: string;
  /** Output lines omitted from the transcript: after `at` lines, `lines` of them. */
  gap?: { readonly at: number; readonly lines: number };
  gapNote?: string;
  /** Capture to show once this command's output is printed. */
  frame?: number;
  /** Timeline items that exist once this command's output is printed (hero stripe). */
  built?: number;
  /** A result worth stopping on: highlighted in the log and over the viewport. */
  flag?: boolean;
  /** This command drove the flipbook frames; they play once its output is printed. */
  flip?: boolean;
};

export type ReplayStep = { label: string; phase?: string; cmds: ReplayCmd[] };

export type ReplayData = {
  steps: ReplayStep[];
  frames: { file: string; alt: string }[];
  flip?: {
    frames: { file: string; time: string }[];
    /** Prefix of each flipbook frame's alt text; the time follows. */
    alt: string;
    /** Milliseconds per frame. */
    interval: number;
  };
};

type Props = ReplayData & {
  /** Accessible name of the replay. */
  label: string;
  /** The terminal's title line. */
  title: string;
  ask?: ReactNode;
  variant: "hero" | "wide";
};

/** Where the replay is: which command of which step, how much of it is typed. */
type Pos = { step: number; cmd: number; chars: number; out: boolean };

const start: Pos = { step: 0, cmd: 0, chars: 0, out: false };

/* The hero card's timeline stripe follows the bolt replay through this. */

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

export function SessionReplay({
  steps,
  frames,
  flip,
  label,
  title,
  ask,
  variant,
}: Props) {
  const last = steps.length - 1;
  const flipLast = (flip?.frames.length ?? 1) - 1;

  const stepDone = useCallback(
    (step: number): Pos => {
      const cmds = steps[step]?.cmds ?? [];
      const c = cmds.length - 1;
      return { step, cmd: c, chars: cmds[c]?.cmd.length ?? 0, out: true };
    },
    [steps],
  );

  const isDone = (p: Pos) =>
    p.cmd === (steps[p.step]?.cmds.length ?? 0) - 1 && p.out;

  /** Every command whose output has been printed at `p`, in order. */
  const printed = (p: Pos): ReplayCmd[] => {
    const list: ReplayCmd[] = [];
    for (let i = 0; i <= p.step; i++) {
      const cmds = steps[i]?.cmds ?? [];
      for (let j = 0; j < cmds.length; j++) {
        const c = cmds[j];
        if (!c) continue;
        if (i < p.step || j < p.cmd || (j === p.cmd && p.out)) list.push(c);
      }
    }
    return list;
  };

  /** The next position and how long to wait before it. */
  const advance = (p: Pos): [Pos, number] => {
    const cmds = steps[p.step]?.cmds ?? [];
    const c = cmds[p.cmd];
    if (!c) return [start, 400];
    if (p.chars < c.cmd.length) {
      // Typing: a little uneven, like a person or an agent pasting in bursts.
      const ch = c.cmd.charCodeAt(p.chars);
      return [{ ...p, chars: p.chars + 1 }, 8 + (ch % 4) * 3];
    }
    if (!p.out) return [{ ...p, out: true }, 180];
    if (p.cmd < cmds.length - 1) {
      const lines = c.out.split("\n").length;
      return [
        { step: p.step, cmd: p.cmd + 1, chars: 0, out: false },
        Math.min(350 + lines * 70, c.flag ? 1300 : 1000),
      ];
    }
    if (p.step < last) return [{ ...start, step: p.step + 1 }, 1100];
    return [start, 3000];
  };

  // The server renders the finished session, so the page reads in full without script.
  const [pos, setPos] = useState<Pos>(() => stepDone(last));
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const termRef = useRef<HTMLPreElement>(null);
  const setBuilt = useContext(BuiltContext);

  // Motion allowed: once the replay comes near the screen, empty the terminal and play.
  // Reduced: stay on the finished session and let the visitor step through it.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setReduced(true);
      return;
    }
    const arm = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        arm.disconnect();
        setPos(start);
        setPlaying(true);
      },
      { rootMargin: "0px 0px 15% 0px" },
    );
    arm.observe(el);
    return () => arm.disconnect();
  }, []);

  // Only run while on screen and while the tab is visible.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let onScreen = false;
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

  // Load every frame once the replay is on screen, so the flipbook never plays
  // half-loaded frames and a step never wipes in over an empty viewport.
  useEffect(() => {
    if (!visible) return;
    for (const f of [...frames, ...(flip?.frames ?? [])]) {
      const img = new Image();
      img.decoding = "async";
      img.src = asset(f.file);
    }
  }, [frames, flip, visible]);

  const shown = printed(pos);
  let frame = -1;
  let flipping = false;
  for (const c of shown) {
    if (c.flip) flipping = true;
    else if (c.frame !== undefined) {
      frame = c.frame;
      flipping = false;
    }
  }
  let built = 0;
  for (const c of shown) if (c.built !== undefined) built = c.built;
  const current = steps[pos.step] ?? steps[0];
  const cmds = current?.cmds ?? [];
  const now = pos.out ? cmds[pos.cmd] : undefined;
  /** The flipbook's own command is the step's last, and it has printed. */
  const atFlip = Boolean(flip && isDone(pos) && cmds[cmds.length - 1]?.flip);

  // Entering the flipbook from the previous step starts it at its first frame.
  const flipOn = flipping ? "on" : "off";
  useEffect(() => {
    if (flipOn === "on") setTick(0);
  }, [flipOn]);

  // The clock.
  useEffect(() => {
    if (!playing || !visible) return;
    let next: Pos;
    let wait: number;
    if (reduced) {
      // Reduced motion, played on request: whole steps, no typing, no flipbook.
      next = pos.step < last ? stepDone(pos.step + 1) : stepDone(0);
      wait = 1800;
    } else if (atFlip && flip && tick < flipLast) {
      // The hands turn one frame at a steady rate, then the session moves on.
      const t = window.setTimeout(() => setTick(tick + 1), flip.interval);
      return () => window.clearTimeout(t);
    } else if (atFlip) {
      next = pos.step < last ? { ...start, step: pos.step + 1 } : start;
      wait = 900;
    } else {
      [next, wait] = advance(pos);
    }
    const t = window.setTimeout(() => setPos(next), wait);
    return () => window.clearTimeout(t);
  });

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

  const go = useCallback(
    (step: number) => {
      const i = Math.max(0, Math.min(last, step));
      setPlaying(false);
      setPos(stepDone(i));
      setTick(0);
    },
    [last, stepDone],
  );

  const toggle = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    // Resume: a finished step moves on to the next one, unless the hands are still turning.
    if (isDone(pos) && !(atFlip && !reduced && tick < flipLast)) {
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
      // let the terminal scroll and the clock slider move
      if (e.target instanceof HTMLPreElement) return;
      if (e.target instanceof HTMLInputElement) return;
      const at = stepRef.current;
      if (e.key === "ArrowRight") go(at + 1);
      else if (e.key === "ArrowLeft") go(at - 1);
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(last);
      else return;
      e.preventDefault();
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [go, last]);

  const progress = isDone(pos)
    ? atFlip && !reduced && flip
      ? 0.5 + (tick / flipLast) * 0.5
      : 1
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
          {out ? <Output c={c} /> : null}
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

  // The scrubber: one segment per step, grouped by phase when the session has phases.
  const phases: { name?: string; from: number; to: number }[] = [];
  steps.forEach((st, i) => {
    const g = phases[phases.length - 1];
    if (g && g.name === st.phase) g.to = i;
    else phases.push({ name: st.phase, from: i, to: i });
  });

  const flipFrame = flip?.frames[tick];

  return (
    <section
      className={`fc-replay fc-replay-${variant}`}
      ref={rootRef}
      aria-label={label}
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

        <div className="fc-rp-phases">
          {phases.map((ph) => (
            <div
              key={ph.from}
              className="fc-rp-phase"
              style={{ flexGrow: ph.to - ph.from + 1 } as CSSProperties}
            >
              <ol
                className="fc-rp-steps"
                aria-label={
                  ph.name ? `Steps: ${ph.name}` : "Steps of the session"
                }
              >
                {steps.slice(ph.from, ph.to + 1).map((st, k) => {
                  const i = ph.from + k;
                  return (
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
                  );
                })}
              </ol>
              {ph.name ? (
                <p
                  className={`fc-rp-phase-name${
                    pos.step >= ph.from && pos.step <= ph.to ? " is-on" : ""
                  }`}
                  aria-hidden="true"
                >
                  {ph.name}
                </p>
              ) : null}
            </div>
          ))}
        </div>

        <div className="fc-rp-view" data-flip={flipping ? "" : undefined}>
          {frames.map((f, i) => (
            // biome-ignore lint/performance/noImgElement: static export, real captures shown as-is
            <img
              key={f.file}
              src={asset(f.file)}
              alt={f.alt}
              width={1200}
              height={900}
              decoding="async"
              loading={
                variant === "hero" || i === frames.length - 1
                  ? undefined
                  : "lazy"
              }
              fetchPriority={
                variant === "hero" && (i === 0 || i === frames.length - 1)
                  ? "high"
                  : "auto"
              }
              className={
                i === frame ? "is-on" : i < frame ? "is-past" : undefined
              }
              aria-hidden={i === frame && !flipping ? undefined : true}
            />
          ))}
          {flip ? (
            <div className="fc-rp-flip" aria-hidden={!flipping}>
              {flip.frames.map((f, i) => (
                // biome-ignore lint/performance/noImgElement: static export, real captures shown as-is
                <img
                  key={f.file}
                  src={asset(f.file)}
                  alt={i === tick ? `${flip.alt} ${f.time}` : ""}
                  width={1000}
                  height={750}
                  decoding="async"
                  loading="lazy"
                  className={
                    i === tick
                      ? "is-on"
                      : i === tick - 1
                        ? "is-past"
                        : undefined
                  }
                  aria-hidden={i === tick ? undefined : true}
                />
              ))}
              <div className="fc-rp-clock" data-ui>
                <p className="fc-rp-time">
                  <span className="fc-sr">Time on the watch: </span>
                  {flipFrame?.time}
                </p>
                <input
                  type="range"
                  min={0}
                  max={flipLast}
                  step={1}
                  value={tick}
                  tabIndex={flipping ? 0 : -1}
                  aria-label="Turn the hands"
                  aria-valuetext={flipFrame?.time}
                  onChange={(e) => {
                    setPlaying(false);
                    setTick(Number(e.currentTarget.value));
                  }}
                />
              </div>
            </div>
          ) : null}
          {now?.flag ? (
            <p className="fc-rp-flag" data-ui key={logKey}>
              {now.out}
            </p>
          ) : null}
        </div>

        <div className="fc-rp-term" data-ui>
          <p className="fc-rp-title">{title}</p>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the output scrolls sideways, so it must be reachable by keyboard */}
          <pre ref={termRef} tabIndex={0}>
            <code>{log}</code>
          </pre>
        </div>
      </div>

      {ask ? <p className="fc-rp-ask">{ask}</p> : null}
    </section>
  );
}

/** One command's output: verbatim, with any omitted lines marked as such. */
function Output({ c }: { c: ReplayCmd }) {
  const body = c.flag ? <span className="fc-rp-mark">{c.out}</span> : c.out;
  if (!c.gap) {
    return (
      <>
        {body}
        {"\n"}
      </>
    );
  }
  const lines = c.out.split("\n");
  return (
    <>
      {`${lines.slice(0, c.gap.at).join("\n")}\n`}
      <span className="fc-rp-gap">
        {`[${c.gap.lines} ${c.gapNote ?? "lines omitted here"}]`}
      </span>
      {`\n${lines.slice(c.gap.at).join("\n")}\n`}
    </>
  );
}
