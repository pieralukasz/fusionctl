import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

/** Where the add-in writes its token and where the CLI reads it. */
export function configDir(env: NodeJS.ProcessEnv = process.env): string {
	const dir = env.FUSIONCTL_CONFIG_DIR ?? '~/.config/fusionctl'
	return dir.startsWith('~') ? join(homedir(), dir.slice(1)) : dir
}

export function bridgePort(env: NodeJS.ProcessEnv = process.env): number {
	const port = Number(env.FUSIONCTL_PORT ?? 18765)
	if (!Number.isInteger(port) || port <= 0 || port > 65535) {
		throw new CliError(`FUSIONCTL_PORT is not a valid port: ${env.FUSIONCTL_PORT}`)
	}
	return port
}

/** An error the CLI prints without a stack trace. `detail` goes to stderr verbatim. */
export class CliError extends Error {
	constructor(
		message: string,
		readonly detail?: string,
		readonly exitCode = 1
	) {
		super(message)
	}
}

export type BridgeRequest = { op: string } & Record<string, unknown>

type BridgeReply = { ok: true; data: unknown } | { ok: false; error: string }

export async function readToken(env: NodeJS.ProcessEnv = process.env): Promise<string> {
	const file = join(configDir(env), 'token')
	try {
		return (await readFile(file, 'utf8')).trim()
	} catch {
		throw new CliError(
			`No bridge token at ${file}.`,
			'Start Fusion with the FusionBridge add-in running (`fusionctl install`, then restart Fusion or run the add-in from Utilities > Add-Ins).'
		)
	}
}

/** Send one request to the FusionBridge add-in and return its `data`, or throw CliError. */
export async function call<T = unknown>(
	req: BridgeRequest,
	opts: { env?: NodeJS.ProcessEnv; timeoutMs?: number } = {}
): Promise<T> {
	const env = opts.env ?? process.env
	const port = bridgePort(env)
	const token = await readToken(env)
	let res: Response
	try {
		res = await fetch(`http://127.0.0.1:${port}/`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'x-fusion-token': token },
			body: JSON.stringify(req),
			signal: AbortSignal.timeout(opts.timeoutMs ?? 620_000)
		})
	} catch (err) {
		if (err instanceof DOMException && err.name === 'TimeoutError') {
			throw new CliError(
				'Fusion did not answer in time.',
				'A modal dialog open in Fusion blocks the bridge: close it and retry.'
			)
		}
		throw new CliError(
			`Bridge unreachable on 127.0.0.1:${port}.`,
			'Is Fusion running with the FusionBridge add-in? Check with `fusionctl doctor`.'
		)
	}
	let reply: BridgeReply
	try {
		reply = (await res.json()) as BridgeReply
	} catch {
		throw new CliError(`Bridge answered HTTP ${res.status} without JSON.`)
	}
	if (res.status === 403) {
		throw new CliError(
			'Bridge rejected the token.',
			'The add-in and the CLI read different token files: check FUSIONCTL_CONFIG_DIR, then restart the add-in.'
		)
	}
	if (!reply.ok) {
		// Bridge operations raise RuntimeError with a message meant for the user; the traceback
		// through the add-in's own files is noise, so keep it only for other exception types.
		const last = reply.error.trimEnd().split('\n').at(-1) ?? ''
		const own = /^RuntimeError: (.+)$/.exec(last)
		if (
			own?.[1] &&
			/bridge_ops\.py", line \d+, in op_\w+\n[^\n]*raise RuntimeError/.test(reply.error)
		) {
			throw new CliError(`${req.op}: ${own[1]}`)
		}
		throw new CliError(`Fusion raised an error (${req.op}).`, reply.error)
	}
	return reply.data as T
}
