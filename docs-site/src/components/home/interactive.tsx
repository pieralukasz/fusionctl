"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { asset } from "@/lib/shared";
import { transcripts } from "./transcripts";

/* ------------------------------------------------------------------ */
/* Hero: the four real captures of the bracket, crossfading slowly.   */
/* ------------------------------------------------------------------ */

const views = [
  {
    view: "iso",
    file: "/shots/bracket-iso.png",
    alt: "The bracket in Fusion's isometric view",
  },
  {
    view: "front",
    file: "/shots/bracket-front.png",
    alt: "The bracket from the front: the L profile with its rounded inner corner",
  },
  {
    view: "top",
    file: "/shots/bracket-top.png",
    alt: "The bracket from above: the base with two holes",
  },
  {
    view: "iso-bottom",
    file: "/shots/bracket-iso-bottom.png",
    alt: "The bracket from below",
  },
] as const;

export function HeroViews() {
  const [active, setActive] = useState(0);
  // A chosen view stays; the slow cycle only runs until someone picks one.
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    if (pinned) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: number | undefined;
    const start = () => {
      stop();
      timer = window.setInterval(
        () => setActive((i) => (i + 1) % views.length),
        5600,
      );
    };
    const stop = () => {
      if (timer !== undefined) window.clearInterval(timer);
      timer = undefined;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pinned]);

  const current = views[active] ?? views[0];

  return (
    <>
      <div className="fc-crook">
        <fieldset className="fc-viewlist">
          <legend className="fc-sr">Camera view</legend>
          {views.map((v, i) => (
            <button
              key={v.view}
              type="button"
              aria-pressed={i === active}
              onClick={() => {
                setPinned(true);
                setActive(i);
              }}
            >
              {v.view}
            </button>
          ))}
        </fieldset>
        <div className="fc-views">
          {views.map((v, i) => (
            // biome-ignore lint/performance/noImgElement: static export, real captures shown as-is
            <img
              key={v.view}
              src={asset(v.file)}
              alt={v.alt}
              width={1600}
              height={1200}
              className={i === active ? "is-on" : undefined}
              aria-hidden={i === active ? undefined : true}
              fetchPriority={i === 0 ? "high" : "low"}
            />
          ))}
        </div>
      </div>
      <p className="fc-stage-caption" aria-live="polite">
        <code>
          fusionctl screenshot shot.png{" "}
          <span className="fc-nowrap">--view {current.view}</span>
        </code>
      </p>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Showcase: the one live thing. Two real states of `length`.         */
/* ------------------------------------------------------------------ */

const states = [
  {
    id: "40",
    tab: "length 40 mm",
    command: "fusionctl run bracket.py --atomic",
    shot: "/shots/bracket-iso.png",
    alt: "The bracket at 40 mm long, isometric view",
    bodies: transcripts.bodies,
    volume: "6168.75",
    size: "40 x 24 x 30",
    holeX: "22",
    holeD: "4.5",
  },
  {
    id: "55",
    tab: "length 55 mm",
    command: "fusionctl params --set length=55mm hole_d=5.5mm",
    shot: "/shots/bracket-iso-55.png",
    alt: "The bracket at 55 mm long after the parameter change, isometric view",
    bodies: transcripts.bodies55,
    volume: "7509.1",
    size: "55 x 24 x 30",
    holeX: "29.5",
    holeD: "5.5",
  },
] as const;

export function ParamSwitch({ children }: { children?: ReactNode }) {
  const [active, setActive] = useState(0);
  const s = states[active] ?? states[0];

  return (
    <div className="fc-show" data-state={s.id}>
      <div className="fc-plate">
        {states.map((st, i) => (
          // biome-ignore lint/performance/noImgElement: static export, real captures shown as-is
          <img
            key={st.id}
            src={asset(st.shot)}
            alt={st.alt}
            width={1600}
            height={1200}
            loading="lazy"
            className={i === active ? "is-on" : undefined}
            aria-hidden={i === active ? undefined : true}
          />
        ))}
      </div>
      <div className="fc-show-text">
        <div
          className="fc-tabs"
          role="tablist"
          aria-label="The bracket's length"
        >
          {states.map((st, i) => (
            <button
              key={st.id}
              type="button"
              role="tab"
              id={`fc-tab-${st.id}`}
              aria-selected={i === active}
              aria-controls="fc-show-panel"
              className="fc-tab"
              onClick={() => setActive(i)}
            >
              {st.tab}
            </button>
          ))}
        </div>
        <div
          className="fc-show-mid"
          id="fc-show-panel"
          role="tabpanel"
          aria-labelledby={`fc-tab-${s.id}`}
        >
          <h2 className="fc-h2" data-reveal>
            change one parameter
          </h2>
          <p className="fc-show-desc" data-reveal>
            Seven user parameters drive the bracket. Set two and Fusion rebuilds
            the timeline; the base holes follow the length because they are
            dimensioned with expressions.
          </p>
          <pre className="fc-term" data-ui data-reveal>
            <code>
              <span className="fc-prompt">$ </span>
              {s.command}
              {"\n"}
              <span className="fc-prompt">$ </span>fusionctl bodies{"\n"}
              {s.bodies}
            </code>
          </pre>
          <dl className="fc-figures" data-reveal>
            <div>
              <dt>volume</dt>
              <dd>{s.volume} mm³</dd>
            </div>
            <div>
              <dt>size</dt>
              <dd>{s.size} mm</dd>
            </div>
            <div>
              <dt>base holes at</dt>
              <dd>x = {s.holeX} mm</dd>
            </div>
            <div>
              <dt>hole diameter</dt>
              <dd>{s.holeD} mm</dd>
            </div>
          </dl>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Commands: a list whose active row shows that command's real output. */
/* ------------------------------------------------------------------ */

type Row = {
  name: string;
  arg: string;
  text: string;
  out:
    | { kind: "term"; title: string; body: string }
    | { kind: "shot"; file: string; alt: string };
};

const rows: Row[] = [
  {
    name: "doctor",
    arg: "exit 0 or 1",
    text: "Checks the add-in install, the token and the live bridge, and says what to fix.",
    out: { kind: "term", title: "fusionctl doctor", body: transcripts.doctor },
  },
  {
    name: "ping",
    arg: "orientation",
    text: "Fusion version, signed-in user, active document, units and model orientation, Y-up or Z-up.",
    out: { kind: "term", title: "fusionctl ping", body: transcripts.ping },
  },
  {
    name: "exec, run",
    arg: "--atomic",
    text: "Runs Python inside Fusion, inline or from a file. With --atomic, a failing script's timeline items are deleted again.",
    out: {
      kind: "term",
      title: "fusionctl exec '…' --atomic   (exit 1)",
      body: transcripts.error,
    },
  },
  {
    name: "timeline",
    arg: "health",
    text: "Every timeline feature with its health, ok, warning or error, and Fusion's message.",
    out: {
      kind: "term",
      title: "fusionctl timeline",
      body: transcripts.timeline,
    },
  },
  {
    name: "bodies",
    arg: "mm, world",
    text: "Bodies in world coordinates: volume in mm³, bounding box in mm, face count.",
    out: { kind: "term", title: "fusionctl bodies", body: transcripts.bodies },
  },
  {
    name: "params",
    arg: "--set",
    text: "Lists the user parameters, or sets and creates them; the model regenerates.",
    out: { kind: "term", title: "fusionctl params", body: transcripts.params },
  },
  {
    name: "interference",
    arg: "overlap",
    text: "Pairwise overlap of all visible solid bodies. Zero overlap does not prove a fit: measure gaps too.",
    out: {
      kind: "term",
      title: "fusionctl interference",
      body: transcripts.interference,
    },
  },
  {
    name: "screenshot",
    arg: "--view",
    text: "Saves the viewport as PNG from one of eight named views, after fitting the model.",
    out: {
      kind: "shot",
      file: "/shots/bracket-front.png",
      alt: "The bracket from the front, saved with --view front",
    },
  },
  {
    name: "apidoc",
    arg: "TERM",
    text: "Searches the adsk API of the Fusion build you have installed, instead of guessing from old samples.",
    out: {
      kind: "term",
      title: "fusionctl apidoc ExtrudeFeatures.addSimple",
      body: transcripts.apidoc,
    },
  },
];

export function CommandList() {
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLOListElement>(null);

  // On scroll, the row nearest the middle of the viewport becomes active.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            const i = Number((e.target as HTMLElement).dataset.index);
            if (!Number.isNaN(i)) setActive(i);
          }
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    for (const li of list.querySelectorAll("li")) io.observe(li);
    return () => io.disconnect();
  }, []);

  return (
    <div className="fc-cmds">
      <div className="fc-cmds-frame">
        {rows.map((r, i) =>
          r.out.kind === "term" ? (
            <div
              key={r.name}
              data-ui
              className={`fc-out${i === active ? " is-on" : ""}`}
              aria-hidden={i === active ? undefined : true}
            >
              <p className="fc-out-title">
                <code>$ {r.out.title}</code>
              </p>
              <pre>
                <code>{r.out.body}</code>
              </pre>
            </div>
          ) : (
            // biome-ignore lint/performance/noImgElement: static export, real capture shown as-is
            <img
              key={r.name}
              src={asset(r.out.file)}
              alt={r.out.alt}
              width={1600}
              height={1200}
              loading="lazy"
              className={`fc-out-shot${i === active ? " is-on" : ""}`}
              aria-hidden={i === active ? undefined : true}
            />
          ),
        )}
      </div>
      <ol className="fc-cmd-list" ref={listRef}>
        {rows.map((r, i) => (
          <li
            key={r.name}
            data-index={i}
            className={i === active ? "is-on" : undefined}
          >
            <button
              type="button"
              className="fc-cmd-row"
              aria-expanded={i === active}
              onClick={() => setActive(i)}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
            >
              <span className="fc-cmd-name">{r.name}</span>
              <span className="fc-cmd-arg">{r.arg}</span>
            </button>
            <div className="fc-cmd-text">
              <p>{r.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Install: the command is the blank in the sentence.                 */
/* ------------------------------------------------------------------ */

const installCommand = "bun install -g github:pieralukasz/fusionctl";

export function InstallSentence() {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(installCommand);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <p className="fc-sentence">
      <span>Install it with</span>{" "}
      <label className="fc-blank">
        <span className="fc-sr">Install command</span>
        <input
          readOnly
          value={installCommand}
          size={installCommand.length}
          onFocus={(e) => e.currentTarget.select()}
        />
      </label>{" "}
      <span>and paste it into a terminal, or</span>{" "}
      <button type="button" className="fc-blank-btn" onClick={copy}>
        {copied ? "copied" : "copy"}
      </button>
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Section entrances: armed only after hydration, so nothing stays     */
/* hidden without script.                                              */
/* ------------------------------------------------------------------ */

export function Reveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector(".fc");
    if (!root) return;
    const groups = root.querySelectorAll<HTMLElement>("[data-reveal-group]");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.05 },
    );
    for (const g of groups) {
      // Already on screen at hydration: leave it alone rather than hide and show it again.
      if (g.getBoundingClientRect().top < window.innerHeight * 0.9) continue;
      const items = g.querySelectorAll<HTMLElement>("[data-reveal]");
      items.forEach((el, i) => {
        el.style.setProperty("--i", String(i));
      });
      g.classList.add("is-armed");
      io.observe(g);
    }
    return () => io.disconnect();
  }, []);
  return null;
}
