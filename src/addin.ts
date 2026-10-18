import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir, platform } from 'node:os'
import { join } from 'node:path'
import ops from '../addin/FusionBridge/bridge_ops.py' with { type: 'text' }
import manifest from '../addin/FusionBridge/FusionBridge.manifest' with { type: 'text' }
import bridge from '../addin/FusionBridge/FusionBridge.py' with { type: 'text' }

/** The add-in is embedded in the CLI (and in compiled binaries), so `install` needs no checkout. */
export const ADDIN_FILES: Record<string, string> = {
	'FusionBridge.py': bridge,
	'bridge_ops.py': ops,
	'FusionBridge.manifest': manifest
}

export const ADDIN_VERSION: string = /BRIDGE_VERSION = "([^"]+)"/.exec(ops)?.[1] ?? 'unknown'

/** Fusion's per-user add-in folder. Override with FUSIONCTL_ADDINS_DIR or `install --dir`. */
export function addinsDir(env: NodeJS.ProcessEnv = process.env): string {
	if (env.FUSIONCTL_ADDINS_DIR) return env.FUSIONCTL_ADDINS_DIR
	const base =
		platform() === 'win32'
			? join(env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'Autodesk')
			: join(homedir(), 'Library', 'Application Support', 'Autodesk')
	return join(base, 'Autodesk Fusion 360', 'API', 'AddIns')
}

export async function installAddin(dir: string): Promise<{ path: string; files: string[] }> {
	const target = join(dir, 'FusionBridge')
	await mkdir(target, { recursive: true })
	for (const [name, content] of Object.entries(ADDIN_FILES)) {
		await writeFile(join(target, name), content)
	}
	return { path: target, files: Object.keys(ADDIN_FILES) }
}

/** Version of the installed copy on disk, or null when it is not installed. */
export async function installedAddinVersion(dir: string): Promise<string | null> {
	try {
		const src = await readFile(join(dir, 'FusionBridge', 'bridge_ops.py'), 'utf8')
		return /BRIDGE_VERSION = "([^"]+)"/.exec(src)?.[1] ?? 'unknown'
	} catch {
		return null
	}
}
