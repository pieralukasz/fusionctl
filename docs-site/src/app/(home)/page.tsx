import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import {
  CommandList,
  InstallSentence,
  ParamSwitch,
  Reveal,
} from "@/components/home/interactive";
import { HeroShell, SessionReplay } from "@/components/home/replay";
import { bolt, watch } from "@/components/home/sessions";
import { agentsUrl, asset, authorUrl, repoUrl } from "@/lib/shared";

const watchScripts = `${repoUrl}/tree/main/examples/watch`;

/** The seven features the bolt session added, as `fusionctl timeline` printed them. */
const timeline = [
  "Hex",
  "Head",
  "Under head",
  "Shank circle",
  "Shank",
  "Tip chamfer",
  "M8 thread",
];

/** One request, at four stops. Header and op names from src/bridge.ts and FusionBridge.py. */
const stops: { clause: ReactNode; lines: string[] }[] = [
  {
    clause: (
      <>
        First the CLI posts it
        <br /> to 127.0.0.1:18765.
      </>
    ),
    lines: [
      "POST http://127.0.0.1:18765/",
      "X-Fusion-Token: <the token file>",
      '{"op": "bodies"}',
    ],
  },
  {
    clause: (
      <>
        Then the add-in checks
        <br /> who sent it.
      </>
    ),
    lines: [
      "POST http://127.0.0.1:18765/",
      '{"op": "bodies"}',
      "Origin header   none",
      "token           matches",
      "queued          yes",
    ],
  },
  {
    clause: (
      <>
        Fusion runs it on
        <br /> its main thread.
      </>
    ),
    lines: [
      '{"op": "bodies"}',
      "Origin, token   ok",
      "custom event    FusionBridgeExec",
      "main thread     op_bodies()",
    ],
  },
  {
    clause: (
      <>
        The answer comes back
        <br /> as JSON.
      </>
    ),
    lines: [
      "200 OK",
      '{"ok": true, "data": [{',
      '  "body": "Bracket",',
      '  "volume_mm3": 6168.75,',
      '  "bbox_size_mm": [40, 24, 30],',
      '  "faces": 16 }]}',
    ],
  },
];

type Tile =
  | {
      kind: "word";
      word: string;
      caption: ReactNode;
      tone: number;
      small?: boolean;
    }
  | { kind: "shot"; file: string; alt: string; caption: ReactNode };

/** Facts the tool keeps exact, from README.md, AGENTS.md and the add-in. */
const tiles: Tile[] = [
  {
    kind: "word",
    word: "cm",
    caption: "the API's unit: mm(5) is 0.5",
    tone: 1,
  },
  {
    kind: "shot",
    file: "/shots/bracket-front.png",
    alt: "The bracket from the front",
    caption: <code>--view front</code>,
  },
  {
    kind: "word",
    word: "18765",
    caption: "port, on 127.0.0.1 only",
    tone: 2,
    small: true,
  },
  { kind: "word", word: "600", caption: "token file mode", tone: 3 },
  { kind: "word", word: "−Z", caption: "sketch +Y on the XZ plane", tone: 0 },
  {
    kind: "shot",
    file: "/shots/bracket-top.png",
    alt: "The bracket from above",
    caption: <code>--view top</code>,
  },
  { kind: "word", word: "7", caption: "timeline items, all ok", tone: 1 },
  {
    kind: "word",
    word: ".step",
    caption: "the source of truth",
    tone: 2,
    small: true,
  },
  { kind: "word", word: "0 1 2", caption: "exit codes", tone: 0, small: true },
  {
    kind: "shot",
    file: "/shots/bracket-iso-bottom.png",
    alt: "The bracket from below",
    caption: <code>--view iso-bottom</code>,
  },
  {
    kind: "word",
    word: ".3mf",
    caption: "for the slicer",
    tone: 1,
    small: true,
  },
];

/** Rules from AGENTS.md, each checked on Fusion 2705.1.30. */
const rules: { name: string; text: string }[] = [
  {
    name: "Units are cm",
    text: "Millimetres in Point3D make the part ten times too large, with no error.",
  },
  {
    name: "XZ: +Y is −Z",
    text: "On the XZ plane a point at height z is P(x, -z, 0).",
  },
  {
    name: "Holes drill away",
    text: "From the XY plane at the bed, drill with NegativeExtentDirection to go up.",
  },
  {
    name: "One X, one dimension",
    text: "Two points sharing an X over-constrain the sketch; tie them with addVerticalPoints.",
  },
  {
    name: "No dialogs",
    text: "A modal dialog blocks Fusion's main thread, so the bridge cannot answer.",
  },
  {
    name: "Look before done",
    text: "No exception is not proof: read timeline and bodies, and look at the screenshots.",
  },
];

/** fusionctl and Autodesk's Fusion MCP Server; sources on /docs/mcp. */
const mcp: {
  name: string;
  tone: "a" | "b";
  points: { key: string; text: ReactNode }[];
  note: ReactNode;
}[] = [
  {
    name: "fusionctl fits when",
    tone: "a",
    points: [
      {
        key: "shell",
        text: "the agent works in a shell: Claude Code, Codex, OpenCode, or your own scripts, Makefiles and CI",
      },
      {
        key: "files",
        text: (
          <>
            the modelling should live in files in git that{" "}
            <code>fusionctl run</code> repeats
          </>
        ),
      },
      {
        key: "checks",
        text: (
          <>
            you want the checks as commands: timeline health, bodies in world
            millimetres, interference, named views, <code>--atomic</code>
          </>
        ),
      },
      {
        key: "help",
        text: (
          <>
            the agent should read{" "}
            <code className="fc-nowrap">fusionctl &lt;cmd&gt; --help</code> only
            when it needs it
          </>
        ),
      },
    ],
    note: "Third-party, one maintainer, not affiliated with Autodesk. Checked on macOS.",
  },
  {
    name: "the Fusion MCP fits when",
    tone: "b",
    points: [
      {
        key: "chat",
        text: "you work in a chat app with no terminal, such as Claude Desktop with its Fusion connector",
      },
      {
        key: "official",
        text: "you want Autodesk's own server and support, with nothing third-party to install",
      },
      {
        key: "tools",
        text: "you want the tool set Autodesk maintains, which your client discovers when it connects",
      },
      {
        key: "cloud",
        text: "you need hubs and projects in the cloud: that is the separate Fusion Data MCP",
      },
    ],
    note: (
      <>
        Turned on in Preferences &gt; General &gt; API. Check that the setting
        is there on your install and licence.
      </>
    ),
  },
];

const order = (i: number) => ({ "--i": i }) as CSSProperties;

function Profile({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M0 0 H11 V27 A3 3 0 0 0 14 30 H40 V38 L38 40 H2 L0 38 Z" />
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <Reveal />
      <header className="fc-bar">
        <Link
          href="/"
          className="fc-wordmark-small"
          aria-label="fusionctl home"
        >
          <Profile className="fc-bar-mark" />
          fusionctl
        </Link>
        <nav aria-label="Main">
          <Link href="/docs">Docs</Link>
          <Link href="/docs/commands">Commands</Link>
          <Link href="/docs/agents">Agents</Link>
          <a href={repoUrl}>GitHub</a>
        </nav>
        <Link href="/docs/installation" className="fc-btn fc-btn-small">
          Install
        </Link>
      </header>

      <main>
        {/* Hero: the printed card with the bolt's timeline stripe, beside the replay of the
            session that built it. The stripe fills as the replay adds each feature. */}
        <HeroShell labelledBy="fc-hero-title">
          <div className="fc-stage">
            <SessionReplay
              {...bolt}
              variant="hero"
              label="Replay of a recorded session: an agent builds an M8 bolt with fusionctl"
              title="the agent's terminal, Fusion 2705.1.30, 18 Oct 2026"
              ask={
                <>
                  <span>The request:</span> “M8 x 20 hex bolt, modelled thread,
                  ready to print.”
                </>
              }
            />
          </div>
          <div className="fc-card">
            <ol className="fc-stripe" aria-label="The bolt's timeline">
              {timeline.map((t, i) => (
                <li key={t} style={order(i)}>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
            <div className="fc-card-mid">
              <p className="fc-wordmark" data-rise style={order(0)}>
                fusionctl
              </p>
              <h1
                id="fc-hero-title"
                className="fc-h1"
                data-rise
                style={order(1)}
              >
                drive fusion from
                <br /> your terminal
              </h1>
              <p className="fc-lead" data-rise style={order(2)}>
                Run Python in your open Autodesk Fusion design, then read the
                part back as numbers and pictures, by hand or from a coding
                agent.
              </p>
              <div data-rise style={order(3)}>
                <Link href="/docs/installation" className="fc-btn">
                  Install
                </Link>
              </div>
            </div>
            <nav className="fc-card-links" aria-label="Start here">
              <Link href="/docs/quickstart">Quickstart</Link>
              <Link href="/docs/commands">Commands</Link>
              <Link href="/docs/agents">For agents</Link>
            </nav>
          </div>
        </HeroShell>

        {/* How it works: one request, four fields. */}
        <section
          className="fc-how"
          aria-labelledby="fc-how-title"
          data-reveal-group
        >
          {stops.map((s, i) => (
            <div key={s.lines[0]} className={`fc-field fc-field-${i}`}>
              {i === 0 ? (
                <h2 id="fc-how-title" className="fc-h2" data-reveal>
                  how a call travels
                </h2>
              ) : null}
              <div className="fc-ticket" data-ui data-reveal>
                <pre>
                  <code>{s.lines.join("\n")}</code>
                </pre>
              </div>
              <p className="fc-clause" data-reveal>
                {s.clause}
              </p>
            </div>
          ))}
        </section>

        {/* The watch: a second, larger replay. Build, assemble and check, then the
            hands turned through an hour by the revolute joints. */}
        <section
          className="fc-watch"
          aria-labelledby="fc-watch-title"
          data-reveal-group
        >
          <div className="fc-watch-head">
            <h2 id="fc-watch-title" className="fc-h2" data-reveal>
              an agent builds a watch
            </h2>
            <div className="fc-watch-text" data-reveal>
              <p>
                It joins parts too. A coding agent built this wristwatch in a
                live Fusion with nothing but fusionctl: 15 scripts, 11
                components, 8 rigid joints and 3 revolute ones that turn the
                hands. Then it changed the case to 36 mm, checked again, and
                drove the hands through an hour.
              </p>
              <p className="fc-watch-links">
                <Link href="/docs/assemblies">Assemblies and joints</Link>
                <a href={watchScripts}>The 15 scripts</a>
                <a href={asset("/files/watch.step")} download>
                  watch.step
                </a>
                <a href={asset("/files/watch.3mf")} download>
                  watch.3mf
                </a>
              </p>
            </div>
          </div>
          <div className="fc-watch-stage">
            <SessionReplay
              {...watch}
              variant="wide"
              label="Replay of a recorded session: an agent builds a wristwatch with fusionctl"
              title="the agent's terminal, Fusion 2705.1.30, 18 Oct 2026"
              ask={
                <>
                  <span>The brief:</span> “a complete, simple analog wristwatch
                  … Set the hands to 10:10:30 at the end.”
                </>
              }
            />
          </div>
        </section>

        {/* Showcase: the one live thing. */}
        <section
          className="fc-showcase"
          aria-label="Change one parameter"
          data-reveal-group
        >
          <ParamSwitch>
            <div className="fc-cells">
              <Link href="/docs/quickstart" className="fc-cell fc-cell-ink">
                Walk through it
              </Link>
              <a
                href={asset("/files/bracket.step")}
                download
                className="fc-cell"
              >
                Download the STEP
              </a>
            </div>
          </ParamSwitch>
        </section>

        {/* The band between the two halves: the profile at full width. */}
        <section className="fc-band" aria-label="Where the numbers come from">
          <div className="fc-band-air" />
          <div className="fc-band-base">
            <p>
              Every number, line of output and picture on this page came from
              Fusion 2705.1.30 on macOS in October 2026.
            </p>
          </div>
        </section>

        {/* Gallery: the facts as a specimen sheet. */}
        <section
          className="fc-gallery"
          aria-labelledby="fc-gallery-title"
          data-reveal-group
        >
          <div className="fc-tile fc-tone-ink" data-reveal>
            <h2 id="fc-gallery-title" className="fc-tile-heading">
              the fine print
            </h2>
          </div>
          {tiles.map((t) =>
            t.kind === "word" ? (
              <div
                key={t.word}
                className={`fc-tile fc-tone-${t.tone}`}
                data-reveal
              >
                <p className={`fc-tile-word${t.small ? " is-long" : ""}`}>
                  {t.word}
                </p>
                <p className="fc-tile-cap">{t.caption}</p>
              </div>
            ) : (
              <figure key={t.file} className="fc-tile fc-tile-shot" data-reveal>
                {/* biome-ignore lint/performance/noImgElement: static export, real captures shown as-is */}
                <img
                  src={asset(t.file)}
                  alt={t.alt}
                  width={1600}
                  height={1200}
                  loading="lazy"
                />
                <figcaption className="fc-tile-cap">{t.caption}</figcaption>
              </figure>
            ),
          )}
        </section>

        {/* List: commands with their real output. */}
        <section
          className="fc-list"
          aria-labelledby="fc-list-title"
          data-reveal-group
        >
          <div className="fc-list-head">
            <h2 id="fc-list-title" className="fc-h2" data-reveal>
              seventeen commands
            </h2>
            <p data-reveal>
              Nine of them below, each with what it printed. Tables on a
              terminal, JSON when piped or with <code>--json</code>.{" "}
              <Link href="/docs/commands">All seventeen in the reference</Link>.
            </p>
          </div>
          <CommandList />
        </section>

        {/* Proof: the agent rules, each checked on a live Fusion. */}
        <section
          className="fc-rules"
          aria-labelledby="fc-rules-title"
          data-reveal-group
        >
          <div className="fc-rule fc-rule-head" data-reveal>
            <h2 id="fc-rules-title" className="fc-h2">
              rules for agents
            </h2>
            <p>
              Every rule in AGENTS.md was checked on a live Fusion, build
              2705.1.30. Point your agent at <a href={agentsUrl}>AGENTS.md</a>{" "}
              and{" "}
              <a href="https://fusionctl.lucaspiera.com/llms-full.txt">
                llms-full.txt
              </a>
              .
            </p>
          </div>
          {rules.map((r) => (
            <div key={r.name} className="fc-rule" data-reveal>
              <h3>{r.name}</h3>
              <p>{r.text}</p>
            </div>
          ))}
        </section>

        {/* fusionctl and Autodesk's Fusion MCP: two fields of equal weight. */}
        <section
          className="fc-mcp"
          aria-labelledby="fc-mcp-title"
          data-reveal-group
        >
          <div className="fc-mcp-head">
            <h2 id="fc-mcp-title" className="fc-h2" data-reveal>
              fusionctl and the fusion mcp
            </h2>
            <p data-reveal>
              Since May 2026 Autodesk ships its own MCP server inside Fusion.
              Both drive the design you have open, and you can turn on both.{" "}
              <Link href="/docs/mcp">The full comparison, with sources</Link>.
            </p>
          </div>
          {mcp.map((side) => (
            <div
              key={side.name}
              className={`fc-mcp-side fc-mcp-${side.tone}`}
              data-reveal
            >
              <h3>{side.name}</h3>
              <ul>
                {side.points.map((pt) => (
                  <li key={pt.key}>{pt.text}</li>
                ))}
              </ul>
              <p className="fc-mcp-note">{side.note}</p>
            </div>
          ))}
        </section>

        {/* Call to action: the command is the blank in the sentence. */}
        <section className="fc-cta" aria-label="Install" data-reveal-group>
          <div data-reveal>
            <InstallSentence />
          </div>
          <p className="fc-cta-note" data-reveal>
            Then <code>fusionctl install</code>, restart Fusion, and{" "}
            <code>fusionctl doctor</code>. Needs Bun 1.2 or later and Fusion,
            including the free personal-use licence. Not on npm.
          </p>
        </section>
      </main>

      <footer className="fc-foot">
        <div className="fc-foot-mark" aria-hidden="true">
          <div className="fc-foot-wall" />
          <svg
            className="fc-foot-fillet"
            aria-hidden="true"
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
          >
            <path d="M0 0 A1 1 0 0 0 1 1 L0 1 Z" />
          </svg>
          <div className="fc-foot-base">
            <span>fusionctl</span>
          </div>
        </div>
        <div className="fc-foot-cols">
          <nav aria-label="Docs">
            <p>Docs</p>
            <Link href="/docs">Introduction</Link>
            <Link href="/docs/installation">Installation</Link>
            <Link href="/docs/quickstart">Quickstart</Link>
            <Link href="/docs/commands">Commands</Link>
          </nav>
          <nav aria-label="Guides">
            <p>Guides</p>
            <Link href="/docs/scripting">Scripting in Fusion</Link>
            <Link href="/docs/verifying">Verifying a part</Link>
            <Link href="/docs/assemblies">Assemblies and joints</Link>
            <Link href="/docs/how-it-works">How it works</Link>
            <Link href="/docs/mcp">fusionctl and MCP</Link>
            <Link href="/docs/troubleshooting">Troubleshooting</Link>
          </nav>
          <nav aria-label="For agents">
            <p>For agents</p>
            <Link href="/docs/agents">Point an agent at it</Link>
            <a href={agentsUrl}>AGENTS.md</a>
            <a href="https://fusionctl.lucaspiera.com/llms.txt">llms.txt</a>
            <a href="https://fusionctl.lucaspiera.com/llms-full.txt">
              llms-full.txt
            </a>
          </nav>
          <nav aria-label="Project">
            <p>Project</p>
            <a href={repoUrl}>GitHub</a>
            <a href={asset("/files/bracket.step")} download>
              bracket.step
            </a>
            <a href={asset("/files/bracket.3mf")} download>
              bracket.3mf
            </a>
            <a href={asset("/files/bolt.step")} download>
              bolt.step
            </a>
            <a href={asset("/files/bolt.3mf")} download>
              bolt.3mf
            </a>
            <a href={asset("/files/watch.step")} download>
              watch.step
            </a>
          </nav>
          <div className="fc-foot-contact">
            <p>
              Made by <a href={authorUrl}>Lucas Piera</a>. MIT licence.
            </p>
            <p>
              fusionctl is not affiliated with or endorsed by Autodesk. Autodesk
              and Fusion are trademarks of Autodesk, Inc.
            </p>
          </div>
        </div>
        <div className="fc-foot-last">
          <p>2026, Lucas Piera</p>
          <Link
            href="/docs/installation"
            className="fc-btn fc-btn-small fc-btn-bone"
          >
            Install
          </Link>
        </div>
      </footer>
    </>
  );
}
