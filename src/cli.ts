#!/usr/bin/env bun
import { parseArgs } from 'node:util'
import pkg from '../package.json' with { type: 'json' }
import { CliError } from './bridge.ts'
import { COMMANDS, type Ctx } from './commands.ts'
import { paint } from './format.ts'

export type Io = {
	stdout: (s: string) => void
	stderr: (s: string) => void
	isTTY: boolean
	env: NodeJS.ProcessEnv
	cwd: string
}

function help(color: boolean): string {
	const out = { json: false, color }
	const width = Math.max(...COMMANDS.map((c) => c.name.length))
	return [
		`${paint(out, 'bold', 'fusionctl')} ${pkg.version}: drive a running Autodesk Fusion session from the terminal.`,
		'',
		'Usage: fusionctl <command> [options] [--json]',
		'',
		...COMMANDS.map((c) => `  ${c.name.padEnd(width)}  ${c.summary}`),
		'',
		'Output is human-readable on a terminal and JSON when piped or with --json.',
		'Run `fusionctl <command> --help` for its options. Docs: https://fusionctl.lucaspiera.com'
	].join('\n')
}

/** Entry point, separated from process globals so tests can call it in-process. */
export async function main(argv: string[], io: Io): Promise<number> {
	const [name, ...rest] = argv
	const color = io.isTTY && !io.env.NO_COLOR
	if (!name || name === '--help' || name === '-h' || name === 'help') {
		io.stdout(help(color))
		return name ? 0 : 2
	}
	if (name === '--version' || name === '-v' || name === 'version') {
		io.stdout(pkg.version)
		return 0
	}
	const cmd = COMMANDS.find((c) => c.name === name)
	if (!cmd) {
		io.stderr(`Unknown command "${name}". Run \`fusionctl --help\`.`)
		return 2
	}

	let parsed: ReturnType<typeof parseArgs>
	try {
		parsed = parseArgs({
			args: rest,
			options: { ...cmd.options, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
			allowPositionals: true,
			strict: true
		})
	} catch (err) {
		io.stderr(`${(err as Error).message}\nUsage: ${cmd.usage}`)
		return 2
	}
	const max = cmd.maxPositionals ?? 0
	if (parsed.positionals.length > max) {
		io.stderr(`Unexpected argument "${parsed.positionals[max]}".\nUsage: ${cmd.usage}`)
		return 2
	}
	if (parsed.values.help) {
		io.stdout(`Usage: ${cmd.usage}\n\n${cmd.summary}`)
		return 0
	}

	const json = Boolean(parsed.values.json) || !io.isTTY
	const ctx: Ctx = {
		env: io.env,
		cwd: io.cwd,
		out: { json, color: color && !json },
		version: pkg.version
	}
	try {
		const res = await cmd.run({ values: parsed.values, positionals: parsed.positionals }, ctx)
		io.stdout(json || res.human === undefined ? JSON.stringify(res.data, null, 2) : res.human)
		return res.exitCode ?? 0
	} catch (err) {
		if (err instanceof CliError) {
			const lines = [paint(ctx.out, 'red', `error: ${err.message}`)]
			if (err.detail) lines.push(err.detail.replace(/\n$/, ''))
			if (err.exitCode === 2) lines.push(`Usage: ${cmd.usage}`)
			io.stderr(lines.join('\n'))
			return err.exitCode
		}
		throw err
	}
}

if (import.meta.main) {
	const code = await main(process.argv.slice(2), {
		stdout: (s) => process.stdout.write(`${s}\n`),
		stderr: (s) => process.stderr.write(`${s}\n`),
		isTTY: Boolean(process.stdout.isTTY),
		env: process.env,
		cwd: process.cwd()
	})
	process.exit(code)
}
