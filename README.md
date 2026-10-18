# fusionctl

Drive a running **Autodesk Fusion** session from the terminal. Build parametric parts from Python
scripts, read the timeline and the bodies back as numbers, take screenshots, export STEP, STL and 3MF.
Made for people who prefer a shell and for coding agents (Claude Code, Codex, OpenCode) that need to
check their own geometry.

```console
$ fusionctl run examples/bracket.py --atomic
$ fusionctl timeline
#  feature       type            health  message
0  L profile     Sketch          ok
1  Bracket body  ExtrudeFeature  ok
2  Hole points   Sketch          ok
3  Base holes    HoleFeature     ok
4  Wall hole     HoleFeature     ok
5  Bend fillet   FilletFeature   ok
6  Bed chamfer   ChamferFeature  ok
$ fusionctl params --set length=55mm hole_d=5.5mm
$ fusionctl bodies
body     where  solid  volume mm³  size mm       min mm       faces
Bracket  root   yes    7509.1      55 x 24 x 30  0 x -12 x 0     16
$ fusionctl export bracket.step
```

Docs: **https://fusionctl.lucaspiera.com**

## Install

Requires [Bun](https://bun.sh) 1.2+ and Fusion (the free personal-use licence works: the API and
add-ins are included).

```sh
bun install -g github:pieralukasz/fusionctl
fusionctl install      # copies the FusionBridge add-in into Fusion's AddIns folder
# restart Fusion (the add-in starts with it), then:
fusionctl doctor
```

From a checkout: `bun install && bun link`, or build a standalone binary with `bun run compile`
(`dist/fusionctl`, the add-in is embedded).

## How it works

Fusion's Python API only exists inside the Fusion process, on its main thread. `fusionctl install`
adds a small add-in, **FusionBridge**, that listens on `127.0.0.1:18765`. Each CLI call is one HTTP
request; the add-in queues it, fires a Fusion custom event, and runs it on the main thread.

```
fusionctl ──HTTP + token──▶ FusionBridge (127.0.0.1) ──custom event──▶ Fusion API on the main thread
```

- The bridge listens on loopback only and requires the token in `~/.config/fusionctl/token`
  (created by the add-in, mode 600). Requests with an `Origin` header are refused, so a web page
  cannot reach it.
- `exec` and `run` execute arbitrary Python as your user inside Fusion. Read scripts from others
  before running them.

## Commands

| Command | What it does |
|---|---|
| `ping` | Fusion version, user, document, units, model orientation (Y-up / Z-up) |
| `doctor` | Checks the install, the token, the bridge, the add-in version |
| `install [--dir]` | Installs or updates the add-in |
| `new` | New parametric design in millimetres |
| `exec 'PY' [--atomic]` / `run FILE.py [--atomic]` | Runs Python in Fusion; `--atomic` deletes the timeline items a failing script added |
| `reset` | Forgets the variables kept between `exec` calls |
| `timeline` | Every feature with its health and message |
| `bodies` | Bodies in world coordinates: volume, bounding box, faces |
| `params [--all]`, `params --set NAME=EXPR ...` | Lists or sets parameters; the model regenerates |
| `interference` | Overlap between all visible solid bodies |
| `apidoc TERM` | Searches the API of the installed Fusion build |
| `screenshot OUT.png [--view iso\|front\|top\|...]` | Saves the viewport |
| `export OUT.step\|.stl\|.3mf\|.f3d` | Exports the design |
| `undo [N]` | Deletes the last N timeline items and lists them |
| `save [--name]`, `reload` | Save, reload the add-in's operations |

Output is a table on a terminal and JSON when piped or with `--json`. Exit codes: `0` success,
`1` Fusion or the script failed, `2` bad arguments.

Scripts get these globals: `app`, `ui`, `design`, `root`, `adsk`, `mm()` (millimetres to the API's
centimetres), `P` (`Point3D.create`), `V` / `VS` (`ValueInput` by real / by string). Set
`result = ...` to return a value as JSON.

## For agents

[`AGENTS.md`](./AGENTS.md) lists the rules that are easy to get wrong (units, sketch-plane axes,
verification). The docs site serves [`/llms.txt`](https://fusionctl.lucaspiera.com/llms.txt) and
[`/llms-full.txt`](https://fusionctl.lucaspiera.com/llms-full.txt).

## Development

```sh
bun install
bun run check     # typecheck + biome + tests (a mock bridge, no Fusion needed)
```

After editing `addin/FusionBridge/bridge_ops.py`: `bun src/cli.ts install && bun src/cli.ts reload`.
Changes to `FusionBridge.py` need an add-in restart.

## Credits

The API search in `apidoc` is adapted from Autodesk's
[FusionMCPSample](https://github.com/AutodeskFusion360/FusionMCPSample) (MIT).

fusionctl is not affiliated with or endorsed by Autodesk. Autodesk and Fusion are trademarks of
Autodesk, Inc.

## License

MIT
