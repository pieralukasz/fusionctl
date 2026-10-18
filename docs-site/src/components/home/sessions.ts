import type { ReplayData } from "./replay";
import { session as s } from "./session";
import { watchSession as w } from "./watch-session";

/* The two recorded sessions the home page replays. Terminal lines come verbatim from the
   generated transcript files; step labels and phase names are ours and are shown as UI.
   A frame is shown only after the command it followed in the recording. */

export const bolt: ReplayData = {
  frames: [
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
  ],
  steps: [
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
  ],
};

/** frames.json in the recording: build frame -> label, all from one fixed 3/4 camera. */
const iso = (n: number, alt: string) => ({
  file: `/watch/frame-${String(n).padStart(2, "0")}.webp`, // taste-skill-ignore: the recording's file names
  alt: `Fusion's viewport, 3/4 view: ${alt}`,
});

/** The 25 top-view frames of 15-turn.py, with the clock time frames.json records for each. */
const times = [
  "10:10:30",
  "10:13:00",
  "10:15:30",
  "10:18:00",
  "10:20:30",
  "10:23:00",
  "10:25:30",
  "10:28:00",
  "10:30:30",
  "10:33:00",
  "10:35:30",
  "10:38:00",
  "10:40:30",
  "10:43:00",
  "10:45:30",
  "10:48:00",
  "10:50:30",
  "10:53:00",
  "10:55:30",
  "10:58:00",
  "11:00:30",
  "11:03:00",
  "11:05:30",
  "11:08:00",
  "11:10:30",
];

const flag = { flag: true } as const;

export const watch: ReplayData = {
  frames: [
    iso(0, "an empty Z-up design"),
    iso(1, "the round case with its dial recess"),
    iso(2, "the case with four lugs"),
    iso(3, "spring-bar holes through the lugs"),
    iso(4, "a knurled crown at 3 o'clock"),
    iso(5, "the caseback under the case"),
    iso(6, "the dial in the recess"),
    iso(7, "twelve hour markers on the dial"),
    iso(8, "the arbor and three hands at 12"),
    iso(9, "glass and bezel on the case"),
    iso(10, "two strap stubs on spring bars"),
    iso(11, "steel, a blue dial, white and red hands, leather straps"),
    iso(12, "the finished watch after the joints were added"),
    iso(13, "the hands set to 10:10:30"),
    iso(14, "the 36 mm case, hands back at 12"),
    iso(15, "the 40 mm watch again at 10:10:30"),
  ],
  steps: [
    {
      phase: "build",
      label: "empty Z-up design",
      cmds: [w["01-ping"], { ...w["02-new"], frame: 0 }],
    },
    { phase: "build", label: "parameters", cmds: [w["03-params"]] },
    {
      phase: "build",
      label: "case + dial recess",
      cmds: [{ ...w["04-case"], frame: 1 }, w["05-bodies"]],
    },
    {
      phase: "build",
      label: "lugs (mirrored twice)",
      cmds: [{ ...w["06-lugs"], frame: 2 }],
    },
    {
      phase: "build",
      label: "spring-bar holes",
      cmds: [{ ...w["07-bar-holes"], frame: 3 }],
    },
    {
      phase: "build",
      label: "knurled crown + stem hole",
      cmds: [{ ...w["08-crown"], frame: 4 }],
    },
    {
      phase: "build",
      label: "caseback (under the case)",
      cmds: [{ ...w["09-caseback"], frame: 5 }],
    },
    { phase: "build", label: "dial", cmds: [{ ...w["10-dial"], frame: 6 }] },
    {
      phase: "build",
      label: "12 hour markers (circular pattern)",
      cmds: [{ ...w["11-markers"], frame: 7 }],
    },
    {
      phase: "build",
      label: "arbor + three hands",
      cmds: [{ ...w["12-hands"], frame: 8 }, w["13-bodies"]],
    },
    {
      phase: "build",
      label: "glass + bezel",
      cmds: [{ ...w["14-glass-bezel"], frame: 9 }],
    },
    {
      phase: "build",
      label: "strap stubs + spring bars",
      cmds: [{ ...w["15-straps"], frame: 10 }],
    },
    {
      phase: "build",
      label: "finishes",
      cmds: [{ ...w["16-finish"], frame: 11 }],
    },
    {
      phase: "assemble and check",
      label: "joints: 8 rigid, 3 revolute",
      cmds: [{ ...w["17-joints"], frame: 12 }],
    },
    {
      phase: "assemble and check",
      label: "10:10:30",
      cmds: [{ ...w["18-time"], frame: 13 }],
    },
    {
      phase: "assemble and check",
      label: "timeline, bodies, interference",
      cmds: [
        { ...w["19-timeline"], gapNote: "rows omitted here, every one ok" },
        w["20-bodies"],
        { ...w["21-interference"], ...flag },
      ],
    },
    {
      phase: "assemble and check",
      label: "case_d = 36 mm (recompute resets the hands to 12:00)",
      cmds: [
        { ...w["23-params-36"], frame: 14 },
        w["24-bodies-36"],
        { ...w["25-interference-36"], ...flag },
      ],
    },
    {
      phase: "assemble and check",
      label: "back to 40 mm, 10:10:30",
      cmds: [w["26-params-40"], { ...w["27-time"], frame: 15 }],
    },
    {
      phase: "time",
      label: "one hour on the revolute joints",
      cmds: [{ ...w["28-turn"], flip: true }],
    },
    {
      phase: "time",
      label: "back to 10:10:30, export",
      cmds: [
        { ...w["29-time"], frame: 15 },
        { ...w["30-interference"], ...flag },
        w["31-export-step"],
        w["32-export-3mf"],
      ],
    },
  ],
  flip: {
    frames: times.map((time, i) => ({
      file: `/watch/turn-top-${String(i).padStart(2, "0")}.webp`, // taste-skill-ignore: the recording's file names
      time,
    })),
    alt: "Fusion's viewport from the top: the watch reading",
    interval: 180,
  },
};
