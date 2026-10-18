export type Output = { json: boolean; color: boolean }

const codes = { bold: 1, dim: 2, red: 31, green: 32, yellow: 33, cyan: 36 } as const
type Style = keyof typeof codes

export function paint(out: Output, style: Style, text: string): string {
	return out.color ? `\x1b[${codes[style]}m${text}\x1b[0m` : text
}

/** Left-aligned plain-text table; numbers right-aligned. */
export function table(
	out: Output,
	head: string[],
	rows: (string | number | null | undefined)[][]
): string {
	const cells = rows.map((r) => r.map((c) => (c === null || c === undefined ? '' : String(c))))
	const widths = head.map((h, i) => Math.max(h.length, ...cells.map((r) => r[i]?.length ?? 0)))
	const line = (r: string[], numeric: boolean[]) =>
		r
			.map((c, i) => (numeric[i] ? c.padStart(widths[i] ?? 0) : c.padEnd(widths[i] ?? 0)))
			.join('  ')
			.trimEnd()
	const numeric = head.map((_, i) =>
		rows.length > 0 ? rows.every((r) => typeof r[i] === 'number' || r[i] == null) : false
	)
	return [paint(out, 'dim', line(head, numeric)), ...cells.map((r) => line(r, numeric))].join('\n')
}

export function keyValues(out: Output, obj: Record<string, unknown>): string {
	const width = Math.max(...Object.keys(obj).map((k) => k.length))
	return Object.entries(obj)
		.map(([k, v]) => `${paint(out, 'dim', k.padEnd(width))}  ${v ?? '-'}`)
		.join('\n')
}

export const fmt = (n: number, digits = 2) =>
	Number.isInteger(n) ? String(n) : n.toFixed(digits).replace(/\.?0+$/, '')

export const vec = (v: number[]) => v.map((n) => fmt(n)).join(' x ')
