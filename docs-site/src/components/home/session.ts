/** Real TTY transcripts of the M8 bolt session (Fusion 2705.1.30, macOS, 18 October 2026),
 * generated from .bolt-session/NN-*.txt. Command lines and output are verbatim; the account line of
 * `ping` is omitted. Do not edit by hand. */
export const session = {
  "01-ping": {
    cmd: "fusionctl ping",
    out: "fusion       2705.1.30\ndocument     Untitled\ndesign       parametric\nunits        mm\norientation  Z-up\nbridge       0.1.0",
  },
  "02-new": {
    cmd: "fusionctl new",
    out: 'New design "Untitled" (mm, parametric, Z-up).',
  },
  "03-params": {
    cmd: "fusionctl run examples/bolt/01-params.py --atomic",
    out: '{\n  "d": "8 mm",\n  "length": "20 mm",\n  "head_af": "13 mm",\n  "head_h": "5.5 mm",\n  "tip": "0.8 mm"\n}',
  },
  "04-head": {
    cmd: "fusionctl run examples/bolt/02-head.py --atomic",
    out: "ok (no output)",
  },
  "04b-bodies": {
    cmd: "fusionctl bodies",
    out: "body  where  solid  volume mm³  size mm           min mm            faces\nBolt  root   yes    804.97      13 x 15.01 x 5.5  -6.5 x -7.51 x 0      8",
  },
  "05-shank": {
    cmd: "fusionctl run examples/bolt/03-shank.py --atomic",
    out: "ok (no output)",
  },
  "05b-bodies": {
    cmd: "fusionctl bodies",
    out: "body  where  solid  volume mm³  size mm            min mm            faces\nBolt  root   yes    1810.28     13 x 15.01 x 25.5  -6.5 x -7.51 x 0     10",
  },
  "06-tip": {
    cmd: "fusionctl run examples/bolt/04-tip.py --atomic",
    out: '{\n  "tip_edges": 1\n}',
  },
  "07-thread": {
    cmd: "fusionctl run examples/bolt/05-thread.py --atomic",
    out: '{\n  "faces": 1,\n  "designation": "M8x1.25",\n  "class": "6g"\n}',
  },
  "08-timeline": {
    cmd: "fusionctl timeline",
    out: "#  feature       type               health       message\n0  Hex           Sketch             ok\n1  Head          ExtrudeFeature     ok\n2  Under head    ConstructionPlane  ok\n3  Shank circle  Sketch             ok\n4  Shank         ExtrudeFeature     ok\n5  Tip chamfer   ChamferFeature     ok\n6  M8 thread     ThreadFeature      ok",
  },
  "09-bodies": {
    cmd: "fusionctl bodies",
    out: "body  where  solid  volume mm³  size mm            min mm            faces\nBolt  root   yes    1605.1      13 x 15.01 x 25.5  -6.5 x -7.51 x 0     15",
  },
  "10-shot": {
    cmd: "fusionctl screenshot bolt-iso.png --view iso",
    out: "/private/tmp/demo/bolt-iso.png",
  },
  "11-export": {
    cmd: "fusionctl export bolt.3mf",
    out: "/private/tmp/demo/bolt.3mf  246.8 KB",
  },
  "12-step": {
    cmd: "fusionctl export bolt.step",
    out: "/private/tmp/demo/bolt.step  271 KB",
  },
} as const;
