import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ADDIN_VERSION } from '../src/addin.ts'
import { main } from '../src/cli.ts'

type Req = { op: string } & Record<string, unknown>

let dir: string
let server: ReturnType<typeof Bun.serve>
let received: Req[] = []
let reply: (req: Req) => { status?: number; body: unknown } = () => ({
	body: { ok: true, data: {} }
})
const TOKEN = 'test-token'

beforeAll(async () => {
	dir = await mkdtemp(join(tmpdir(), 'fusionctl-'))
	await writeFile(join(dir, 'token'), `${TOKEN}\n`)
	server = Bun.serve({
		port: 0,
		hostname: '127.0.0.1',
		async fetch(r) {
			if (r.headers.get('x-fusion-token') !== TOKEN) {
				return Response.json({ ok: false, error: 'forbidden' }, { status: 403 })
			}
			const req = (await r.json()) as Req
			received.push(req)
			const { status, body } = reply(req)
			return Response.json(body, { status: status ?? 200 })
		}
	})
})

afterAll(() => server.stop(true))
beforeEach(() => {
	received = []
	reply = () => ({ body: { ok: true, data: {} } })
})

async function run(args: string[], opts: { tty?: boolean; env?: Record<string, string> } = {}) {
	let stdout = ''
	let stderr = ''
	const code = await main(args, {
		stdout: (s) => {
			stdout += `${s}\n`
		},
		stderr: (s) => {
			stderr += `${s}\n`
		},
		isTTY: opts.tty ?? false,
		env: {
			FUSIONCTL_CONFIG_DIR: dir,
			FUSIONCTL_PORT: String(server.port),
			FUSIONCTL_ADDINS_DIR: join(dir, 'AddIns'),
			NO_COLOR: '1',
			...opts.env
		},
		cwd: dir
	})
	return { code, stdout, stderr }
}

describe('arguments', () => {
	test('no command prints help and exits 2', async () => {
		const r = await run([])
		expect(r.code).toBe(2)
		expect(r.stdout).toContain('Usage: fusionctl <command>')
	})

	test('unknown command exits 2', async () => {
		const r = await run(['frobnicate'])
		expect(r.code).toBe(2)
		expect(r.stderr).toContain('Unknown command')
	})

	test('unknown option exits 2 with usage', async () => {
		const r = await run(['timeline', '--nope'])
		expect(r.code).toBe(2)
		expect(r.stderr).toContain('Usage: fusionctl timeline')
	})

	test('bad --set exits 2 without calling Fusion', async () => {
		const r = await run(['params', '--set', 'noequals'])
		expect(r.code).toBe(2)
		expect(received).toHaveLength(0)
	})

	test('extra positional arguments are an error, not silently ignored', async () => {
		const r = await run(['timeline', 'extra'])
		expect(r.code).toBe(2)
		expect(r.stderr).toContain('Unexpected argument "extra"')
		const p = await run(['params', 'width=3mm'])
		expect(p.code).toBe(2)
		expect(p.stderr).toContain('Did you mean --set?')
		expect(received).toHaveLength(0)
	})

	test('bad screenshot view exits 2', async () => {
		const r = await run(['screenshot', 'a.png', '--view', 'sideways'])
		expect(r.code).toBe(2)
		expect(received).toHaveLength(0)
	})
})

describe('requests', () => {
	test('run sends the file content, absolute filename and atomic flag', async () => {
		await writeFile(join(dir, 'part.py'), 'result = 42\n')
		reply = () => ({ body: { ok: true, data: { stdout: 'hi\n', result: 42 } } })
		const r = await run(['run', 'part.py', '--atomic'], { tty: true })
		expect(r.code).toBe(0)
		expect(received[0]).toEqual({
			op: 'exec',
			code: 'result = 42\n',
			filename: join(dir, 'part.py'),
			atomic: true
		})
		expect(r.stdout).toBe('hi\n42\n')
	})

	test('params --set parses NAME=EXPR, keeping = inside the expression', async () => {
		reply = (req) => ({ body: { ok: true, data: { set: req.set } } })
		await run(['params', '--set', 'width=40 mm', '--set', 'expr=a=b'])
		expect(received[0]).toEqual({ op: 'params', set: { width: '40 mm', expr: 'a=b' } })
		await run(['params', '--set', 'hole_d=5.5mm', 'length=55mm'])
		expect(received[1]).toEqual({ op: 'params', set: { hole_d: '5.5mm', length: '55mm' } })
	})

	test('screenshot resolves the path against cwd and parses size', async () => {
		reply = (req) => ({ body: { ok: true, data: { path: req.path, ok: true } } })
		await run(['screenshot', 'shots/iso.png', '--view', 'iso', '--size', '800x600'])
		expect(received[0]).toEqual({
			op: 'screenshot',
			path: join(dir, 'shots/iso.png'),
			view: 'iso',
			width: 800,
			height: 600
		})
	})
})

describe('output', () => {
	const timeline = [
		{ index: 0, name: 'Sketch1', type: 'Sketch', health: 'ok', message: null, suppressed: false },
		{
			index: 1,
			name: 'Fillet1',
			type: 'FilletFeature',
			health: 'error',
			message: 'radius too large',
			suppressed: false
		}
	]

	test('JSON when piped', async () => {
		reply = () => ({ body: { ok: true, data: timeline } })
		const r = await run(['timeline'])
		expect(JSON.parse(r.stdout)).toEqual(timeline)
	})

	test('table on a terminal, JSON with --json', async () => {
		reply = () => ({ body: { ok: true, data: timeline } })
		const human = await run(['timeline'], { tty: true })
		expect(human.stdout).toContain('Fillet1')
		expect(human.stdout).toContain('radius too large')
		expect(() => JSON.parse(human.stdout)).toThrow()
		const forced = await run(['timeline', '--json'], { tty: true })
		expect(JSON.parse(forced.stdout)).toEqual(timeline)
	})
})

describe('errors', () => {
	test('a Fusion traceback goes to stderr with exit 1', async () => {
		reply = () => ({ body: { ok: false, error: 'Traceback ...\nRuntimeError: 3 : boom' } })
		const r = await run(['exec', 'x'])
		expect(r.code).toBe(1)
		expect(r.stderr).toContain('RuntimeError: 3 : boom')
		expect(r.stdout).toBe('')
	})

	test('a failing script shows only its own frames and the rollback, exit 1', async () => {
		reply = () => ({
			body: {
				ok: true,
				data: {
					stdout: 'built sketch\n',
					error:
						'Traceback (script frames only):\n  File "part.py", line 3\nRuntimeError: 3 : boom\n',
					rolled_back: ['Extrude1', 'Sketch1']
				}
			}
		})
		const r = await run(['exec', 'x', '--atomic'])
		expect(r.code).toBe(1)
		expect(r.stderr).toContain('built sketch')
		expect(r.stderr).toContain('RuntimeError: 3 : boom')
		expect(r.stderr).toContain('rolled back 2 timeline item(s): Extrude1, Sketch1')
	})

	test('a deliberate bridge error is shown as one line, without add-in frames', async () => {
		reply = () => ({
			body: {
				ok: false,
				error:
					'Traceback (most recent call last):\n  File "/x/bridge_ops.py", line 268, in op_undo\n    raise RuntimeError("only %d timeline item(s) exist" % tl.count)\nRuntimeError: only 3 timeline item(s) exist\n'
			}
		})
		const r = await run(['undo', '9'])
		expect(r.code).toBe(1)
		expect(r.stderr.trim()).toBe('error: undo: only 3 timeline item(s) exist')
	})

	test('undo reports what it removed', async () => {
		reply = () => ({
			body: { ok: true, data: { removed: ['Shank', 'Shank circle'], timeline_count: 3 } }
		})
		const r = await run(['undo', '2'], { tty: true })
		expect(received[0]).toEqual({ op: 'undo', n: 2 })
		expect(r.stdout).toContain('Removed Shank, Shank circle. 3 timeline item(s) left.')
	})

	test('wrong token is reported as a token problem', async () => {
		const other = await mkdtemp(join(tmpdir(), 'fusionctl-'))
		await writeFile(join(other, 'token'), 'wrong')
		const r = await run(['ping'], { env: { FUSIONCTL_CONFIG_DIR: other } })
		expect(r.code).toBe(1)
		expect(r.stderr).toContain('rejected the token')
	})

	test('missing token explains how to start the add-in', async () => {
		const r = await run(['ping'], { env: { FUSIONCTL_CONFIG_DIR: join(dir, 'missing') } })
		expect(r.code).toBe(1)
		expect(r.stderr).toContain('No bridge token')
	})

	test('unreachable bridge points at doctor', async () => {
		const r = await run(['ping'], { env: { FUSIONCTL_PORT: '1' } })
		expect(r.code).toBe(1)
		expect(r.stderr).toContain('fusionctl doctor')
	})
})

describe('install and doctor', () => {
	test('install writes the embedded add-in, doctor sees the version', async () => {
		const r = await run(['install'])
		expect(r.code).toBe(0)
		const ops = await readFile(join(dir, 'AddIns', 'FusionBridge', 'bridge_ops.py'), 'utf8')
		expect(ops).toContain(`BRIDGE_VERSION = "${ADDIN_VERSION}"`)
		const manifest = JSON.parse(
			await readFile(join(dir, 'AddIns', 'FusionBridge', 'FusionBridge.manifest'), 'utf8')
		)
		expect(manifest.type).toBe('addin')

		reply = () => ({
			body: {
				ok: true,
				data: { version: '2705', user: 'me', orientation: 'Z-up', bridge: ADDIN_VERSION }
			}
		})
		const d = await run(['doctor'])
		expect(d.code).toBe(0)
		expect(JSON.parse(d.stdout).ok).toBe(true)
	})

	test('doctor fails when the running add-in is outdated', async () => {
		await run(['install'])
		reply = () => ({
			body: {
				ok: true,
				data: { version: '2705', user: 'me', orientation: 'Z-up', bridge: '0.0.1' }
			}
		})
		const d = await run(['doctor'], { tty: true })
		expect(d.code).toBe(1)
		expect(d.stdout).toContain('restart the add-in')
	})
})
