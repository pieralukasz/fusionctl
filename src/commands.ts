import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { ParseArgsConfig } from 'node:util'
import { ADDIN_VERSION, addinsDir, installAddin, installedAddinVersion } from './addin.ts'
import { type BridgeRequest, CliError, call, configDir } from './bridge.ts'
import { fmt, keyValues, type Output, paint, table, vec } from './format.ts'

export type Ctx = { env: NodeJS.ProcessEnv; cwd: string; out: Output; version: string }
type Values = Record<string, string | boolean | (string | boolean)[] | undefined>
type Result = { data: unknown; human?: string; exitCode?: number }

export type Command = {
	name: string
	usage: string
	summary: string
	options?: ParseArgsConfig['options']
	/** Positional arguments accepted; extra ones are a usage error instead of being ignored. */
	maxPositionals?: number
	run: (args: { values: Values; positionals: string[] }, ctx: Ctx) => Promise<Result>
}

const VIEWS = ['iso', 'iso-bottom', 'front', 'back', 'top', 'bottom', 'left', 'right']

function need(positionals: string[], index: number, what: string): string {
	const v = positionals[index]
	if (v === undefined) throw new CliError(`Missing ${what}.`, undefined, 2)
	return v
}

const bridgeCall = (ctx: Ctx, req: BridgeRequest) => call(req, { env: ctx.env })

/** exec/run share output handling: script stdout first, then `result` as JSON. */
function scriptResult(
	data: { stdout?: string; result?: unknown; error?: string; rolled_back?: string[] | null },
	ctx: Ctx
): Result {
	if (data.error) {
		const detail = [data.stdout?.replace(/\n$/, ''), data.error.replace(/\n$/, '')]
		if (data.rolled_back) {
			detail.push(
				`--atomic: rolled back ${data.rolled_back.length} timeline item(s): ${data.rolled_back.join(', ') || '-'}`
			)
		}
		throw new CliError('Script failed.', detail.filter(Boolean).join('\n'))
	}
	const parts: string[] = []
	if (data.stdout) parts.push(data.stdout.replace(/\n$/, ''))
	if (data.result !== undefined && data.result !== null)
		parts.push(JSON.stringify(data.result, null, 2))
	return { data, human: parts.join('\n') || paint(ctx.out, 'dim', 'ok (no output)') }
}

type Ping = {
	version: string
	user: string | null
	document: string | null
	design_type: string | null
	units: string | null
	orientation: string
	bridge?: string
}

type TimelineItem = {
	index: number
	name: string
	type: string | null
	health: string
	message: string | null
	suppressed: boolean
}

type Body = {
	component: string
	occurrence: string | null
	body: string
	solid: boolean
	volume_mm3: number
	bbox_min_mm: number[]
	bbox_size_mm: number[]
	faces: number
}

export const COMMANDS: Command[] = [
	{
		name: 'ping',
		usage: 'fusionctl ping',
		summary:
			'Fusion version, signed-in user, active document, units and model orientation (Y-up / Z-up).',
		async run(_, ctx) {
			const d = (await bridgeCall(ctx, { op: 'ping' })) as Ping
			return {
				data: d,
				human: keyValues(ctx.out, {
					fusion: d.version,
					user: d.user,
					document: d.document,
					design: d.design_type,
					units: d.units,
					orientation: d.orientation,
					bridge: d.bridge ?? 'unknown (older add-in)'
				})
			}
		}
	},
	{
		name: 'doctor',
		usage: 'fusionctl doctor',
		summary: 'Check the add-in install, the token and the live bridge, and say what to fix.',
		async run(_, ctx) {
			const checks: { check: string; ok: boolean; detail: string }[] = []
			const installed = await installedAddinVersion(addinsDir(ctx.env))
			checks.push({
				check: 'add-in installed',
				ok: installed === ADDIN_VERSION,
				detail:
					installed === null
						? `not found in ${addinsDir(ctx.env)}: run \`fusionctl install\``
						: installed === ADDIN_VERSION
							? `v${installed}`
							: `v${installed} on disk, CLI ships v${ADDIN_VERSION}: run \`fusionctl install\` and restart the add-in`
			})
			let ping: Ping | null = null
			try {
				ping = (await bridgeCall(ctx, { op: 'ping' })) as Ping
				checks.push({ check: 'bridge reachable', ok: true, detail: `Fusion ${ping.version}` })
			} catch (err) {
				const e = err as CliError
				checks.push({
					check: 'bridge reachable',
					ok: false,
					detail: `${e.message} ${e.detail ?? ''}`.trim()
				})
			}
			if (ping) {
				checks.push({
					check: 'running add-in version',
					ok: ping.bridge === ADDIN_VERSION,
					detail:
						ping.bridge === ADDIN_VERSION
							? `v${ping.bridge}`
							: `running v${ping.bridge ?? '?'}: restart the add-in (Utilities > Add-Ins) or Fusion`
				})
				checks.push({
					check: 'signed in',
					ok: Boolean(ping.user),
					detail: ping.user ?? 'sign in to Fusion'
				})
				checks.push({
					check: 'orientation',
					ok: true,
					detail: `${ping.orientation} (affects which plane is the floor)`
				})
			}
			const ok = checks.every((c) => c.ok)
			const human = [
				...checks.map(
					(c) =>
						`${c.ok ? paint(ctx.out, 'green', 'ok  ') : paint(ctx.out, 'red', 'FAIL')}  ${c.check.padEnd(23)} ${c.detail}`
				),
				paint(ctx.out, 'dim', `config: ${configDir(ctx.env)}`)
			].join('\n')
			return { data: { ok, checks }, human, exitCode: ok ? 0 : 1 }
		}
	},
	{
		name: 'install',
		usage: 'fusionctl install [--dir PATH]',
		summary: "Copy the FusionBridge add-in into Fusion's AddIns folder (it starts with Fusion).",
		options: { dir: { type: 'string' } },
		async run({ values }, ctx) {
			const dir = typeof values.dir === 'string' ? resolve(ctx.cwd, values.dir) : addinsDir(ctx.env)
			const res = await installAddin(dir)
			return {
				data: { ...res, version: ADDIN_VERSION },
				human: [
					`Installed FusionBridge v${ADDIN_VERSION} to ${res.path}`,
					'Next: restart Fusion, or run it once from Utilities > Add-Ins > FusionBridge > Run.',
					'Then check with `fusionctl doctor`.'
				].join('\n')
			}
		}
	},
	{
		name: 'new',
		usage: 'fusionctl new',
		summary: 'New parametric design in millimetres; clears the persistent exec globals.',
		async run(_, ctx) {
			const d = (await bridgeCall(ctx, { op: 'new' })) as { document: string; orientation: string }
			return { data: d, human: `New design "${d.document}" (mm, parametric, ${d.orientation}).` }
		}
	},
	{
		name: 'exec',
		maxPositionals: 1,
		usage: "fusionctl exec 'PYTHON' [--atomic]",
		summary:
			'Run Python inside Fusion. Globals: app ui design root adsk mm P V VS. Set `result = ...` to return JSON.',
		options: { atomic: { type: 'boolean' } },
		async run({ values, positionals }, ctx) {
			const code = need(positionals, 0, 'Python code')
			const d = await bridgeCall(ctx, { op: 'exec', code, atomic: Boolean(values.atomic) })
			return scriptResult(d as { stdout?: string; result?: unknown }, ctx)
		}
	},
	{
		name: 'run',
		maxPositionals: 1,
		usage: 'fusionctl run FILE.py [--atomic]',
		summary:
			'Like exec, from a file. --atomic deletes the timeline items the script added if it fails.',
		options: { atomic: { type: 'boolean' } },
		async run({ values, positionals }, ctx) {
			const file = resolve(ctx.cwd, need(positionals, 0, 'script file'))
			const code = await readFile(file, 'utf8').catch(() => {
				throw new CliError(`Cannot read ${file}.`, undefined, 2)
			})
			const d = await bridgeCall(ctx, {
				op: 'exec',
				code,
				filename: file,
				atomic: Boolean(values.atomic)
			})
			return scriptResult(d as { stdout?: string; result?: unknown }, ctx)
		}
	},
	{
		name: 'reset',
		usage: 'fusionctl reset',
		summary: 'Forget the variables kept between exec/run calls.',
		async run(_, ctx) {
			return { data: await bridgeCall(ctx, { op: 'reset' }), human: 'Exec globals cleared.' }
		}
	},
	{
		name: 'timeline',
		usage: 'fusionctl timeline',
		summary: 'Every timeline feature with its health (ok / warning / error) and message.',
		async run(_, ctx) {
			const items = (await bridgeCall(ctx, { op: 'timeline' })) as
				| TimelineItem[]
				| { error: string }
			if (!Array.isArray(items)) throw new CliError(items.error)
			const health = (h: string) =>
				h === 'ok'
					? paint(ctx.out, 'green', h)
					: paint(ctx.out, h === 'error' ? 'red' : 'yellow', h)
			return {
				data: items,
				human:
					items.length === 0
						? paint(ctx.out, 'dim', 'Timeline is empty.')
						: table(
								ctx.out,
								['#', 'feature', 'type', 'health', 'message'],
								items.map((t) => [
									t.index,
									t.name,
									t.type,
									health(t.health),
									t.message ?? (t.suppressed ? 'suppressed' : '')
								])
							)
			}
		}
	},
	{
		name: 'bodies',
		usage: 'fusionctl bodies',
		summary: 'Bodies in world coordinates: volume (mm³), bounding box (mm), face count.',
		async run(_, ctx) {
			const bodies = (await bridgeCall(ctx, { op: 'bodies' })) as Body[]
			return {
				data: bodies,
				human:
					bodies.length === 0
						? paint(ctx.out, 'dim', 'No bodies.')
						: table(
								ctx.out,
								['body', 'where', 'solid', 'volume mm³', 'size mm', 'min mm', 'faces'],
								bodies.map((b) => [
									b.body,
									b.occurrence ?? 'root',
									b.solid ? 'yes' : 'NO',
									fmt(b.volume_mm3),
									vec(b.bbox_size_mm),
									vec(b.bbox_min_mm),
									b.faces
								])
							)
			}
		}
	},
	{
		name: 'params',
		usage: 'fusionctl params [--all] | params --set NAME=EXPR [NAME=EXPR ...]',
		summary: 'List user parameters (--all: model parameters too), or set/create them with --set.',
		options: { set: { type: 'string', multiple: true }, all: { type: 'boolean' } },
		maxPositionals: Number.POSITIVE_INFINITY,
		async run({ values, positionals }, ctx) {
			const flagged = (values.set as string[] | undefined) ?? []
			if (flagged.length === 0 && positionals.length > 0) {
				throw new CliError(
					`Unexpected argument "${positionals[0]}". Did you mean --set?`,
					undefined,
					2
				)
			}
			const sets = [...flagged, ...positionals]
			if (sets.length > 0) {
				const set: Record<string, string> = {}
				for (const s of sets) {
					const i = s.indexOf('=')
					if (i < 1) throw new CliError(`--set expects NAME=EXPR, got "${s}".`, undefined, 2)
					set[s.slice(0, i)] = s.slice(i + 1)
				}
				const d = (await bridgeCall(ctx, { op: 'params', set })) as { set: Record<string, string> }
				return { data: d, human: keyValues(ctx.out, d.set) }
			}
			type Param = {
				name: string
				expression: string
				value: number
				display?: string
				unit: string
				user: boolean
			}
			const all = (await bridgeCall(ctx, { op: 'params' })) as Param[]
			const shown = values.all ? all : all.filter((p) => p.user)
			return {
				data: shown,
				human:
					shown.length === 0
						? paint(
								ctx.out,
								'dim',
								values.all ? 'No parameters.' : 'No user parameters (try --all).'
							)
						: table(
								ctx.out,
								['name', 'expression', 'value', 'kind'],
								shown.map((p) => [p.name, p.expression, p.display ?? '', p.user ? 'user' : 'model'])
							)
			}
		}
	},
	{
		name: 'interference',
		usage: 'fusionctl interference',
		summary:
			'Pairwise interference of all visible solid bodies. Zero overlap does not prove a fit: measure gaps too.',
		async run(_, ctx) {
			type R = { bodies: number; interferences: { a: string; b: string; volume_mm3: number }[] }
			const d = (await bridgeCall(ctx, { op: 'interference' })) as R
			return {
				data: d,
				human:
					d.interferences.length === 0
						? `No interference between ${d.bodies} solid bod${d.bodies === 1 ? 'y' : 'ies'}.`
						: table(
								ctx.out,
								['body a', 'body b', 'overlap mm³'],
								d.interferences.map((i) => [i.a, i.b, fmt(i.volume_mm3, 4)])
							)
			}
		}
	},
	{
		name: 'apidoc',
		maxPositionals: 1,
		usage: 'fusionctl apidoc TERM [--kind class|member|text|all] [--limit N]',
		summary: "Search the live adsk API of this Fusion build, e.g. 'ExtrudeFeatures.addSimple'.",
		options: { kind: { type: 'string', default: 'all' }, limit: { type: 'string', default: '5' } },
		async run({ values, positionals }, ctx) {
			const term = need(positionals, 0, 'search term')
			const kind = String(values.kind)
			if (!['class', 'member', 'text', 'all'].includes(kind)) {
				throw new CliError(`--kind must be class, member, text or all.`, undefined, 2)
			}
			type Doc = {
				name: string
				type: string
				doc?: string
				signature?: string
				readonly?: boolean
				properties?: { name: string }[]
				functions?: { name: string }[]
			}
			const d = (await bridgeCall(ctx, {
				op: 'apidoc',
				term,
				kind,
				limit: Number(values.limit)
			})) as { exact: Doc[]; partial: Doc[] }
			const lines: string[] = []
			for (const e of d.exact) {
				lines.push(
					paint(ctx.out, 'bold', `${e.name}${e.signature ?? ''}`) +
						(e.readonly ? paint(ctx.out, 'dim', '  (read-only)') : '')
				)
				if (e.doc) lines.push(e.doc.trim().replace(/^/gm, '  '))
				if (e.properties?.length)
					lines.push(`  properties: ${e.properties.map((p) => p.name).join(', ')}`)
				if (e.functions?.length)
					lines.push(`  functions: ${e.functions.map((f) => f.name).join(', ')}`)
				lines.push('')
			}
			if (d.partial.length)
				lines.push(paint(ctx.out, 'dim', 'also matches:'), ...d.partial.map((p) => `  ${p.name}`))
			return {
				data: d,
				human: lines.join('\n').trim() || paint(ctx.out, 'dim', `Nothing matches "${term}".`)
			}
		}
	},
	{
		name: 'screenshot',
		maxPositionals: 1,
		usage: `fusionctl screenshot OUT.png [--view ${VIEWS.join('|')}] [--size 1280x960]`,
		summary: 'Save the viewport as PNG, optionally from a named view (fits the model first).',
		options: { view: { type: 'string' }, size: { type: 'string', default: '1280x960' } },
		async run({ values, positionals }, ctx) {
			const path = resolve(ctx.cwd, need(positionals, 0, 'output path'))
			const view = values.view as string | undefined
			if (view && !VIEWS.includes(view))
				throw new CliError(`--view must be one of: ${VIEWS.join(', ')}.`, undefined, 2)
			const m = /^(\d+)x(\d+)$/i.exec(String(values.size))
			if (!m) throw new CliError('--size expects WIDTHxHEIGHT, e.g. 1280x960.', undefined, 2)
			const d = (await bridgeCall(ctx, {
				op: 'screenshot',
				path,
				view,
				width: Number(m[1]),
				height: Number(m[2])
			})) as { path: string; ok: boolean }
			if (!d.ok) throw new CliError('Fusion could not save the screenshot.')
			return { data: d, human: d.path }
		}
	},
	{
		name: 'export',
		maxPositionals: 1,
		usage: 'fusionctl export OUT.step|.stl|.3mf|.f3d',
		summary: 'Export the whole design; the format follows the extension.',
		async run({ positionals }, ctx) {
			const path = resolve(ctx.cwd, need(positionals, 0, 'output path'))
			if (!/\.(step|stp|stl|3mf|f3d)$/i.test(path))
				throw new CliError('Extension must be .step, .stp, .stl, .3mf or .f3d.', undefined, 2)
			const d = (await bridgeCall(ctx, { op: 'export', path })) as {
				path: string
				ok: boolean
				bytes: number
			}
			if (!d.ok || d.bytes === 0) throw new CliError(`Export failed: ${path}`)
			return {
				data: d,
				human: `${d.path}  ${paint(ctx.out, 'dim', `${fmt(d.bytes / 1024, 1)} KB`)}`
			}
		}
	},
	{
		name: 'undo',
		maxPositionals: 1,
		usage: 'fusionctl undo [N]',
		summary:
			'Delete the last N timeline items (default 1) and list what was removed. Parameter edits are not undone.',
		async run({ positionals }, ctx) {
			const n = Number(positionals[0] ?? 1)
			if (!Number.isInteger(n) || n < 1)
				throw new CliError('N must be a positive integer.', undefined, 2)
			const d = (await bridgeCall(ctx, { op: 'undo', n })) as {
				removed: string[]
				timeline_count: number
			}
			return {
				data: d,
				human: `Removed ${d.removed.join(', ')}. ${d.timeline_count} timeline item(s) left.`
			}
		}
	},
	{
		name: 'save',
		maxPositionals: 1,
		usage: 'fusionctl save [--name NAME] [MESSAGE]',
		summary: 'Save the document (new documents need --name; they go to the active project).',
		options: { name: { type: 'string' } },
		async run({ values, positionals }, ctx) {
			const d = await bridgeCall(ctx, {
				op: 'save',
				name: values.name,
				description: positionals[0] ?? 'fusionctl save'
			})
			return { data: d, human: 'Saved.' }
		}
	},
	{
		name: 'reload',
		usage: 'fusionctl reload',
		summary: 'Reload bridge_ops.py inside Fusion after editing the add-in (no restart).',
		async run(_, ctx) {
			const d = (await bridgeCall(ctx, { op: 'reload' })) as { ops: string[] }
			return { data: d, human: `Reloaded ${d.ops.length} operations.` }
		}
	}
]
