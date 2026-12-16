// The three globals a launched app reaches that `--user-data-dir` does NOT
// cover. Sharing one corrupts silently rather than erroring:
//   DISPLAY: one X11 clipboard per display; specs read it back.
//   TMPDIR: the Clipboard module's launch sweep deletes every diffbro-clipboard-* dir there.
//   HOME: the CLI shim installs to ~/.local/bin and refuses to clobber.
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

// The one place the worker count is written; the display pool, compose and CI read it.
export const DEFAULT_WORKERS = 4

// Not TEST_WORKER_INDEX: that grows all run and would outrun a fixed display pool.
const workerIndex = (): number => Number(process.env['TEST_PARALLEL_INDEX'] ?? 0)

// Above :99, which the container's interactive dev app and noVNC own.
const FIRST_DISPLAY = 100

const socketFor = (display: string): string => `/tmp/.X11-unix/X${display.slice(1)}`

// Missing, it THROWS: falling back would put two workers on one clipboard.
export function displayFor(index = workerIndex()): string {
  const wanted = `:${String(FIRST_DISPLAY + index)}`
  if (existsSync(socketFor(wanted))) return wanted
  const ambient = process.env['DISPLAY']
  if (index === 0 && ambient !== undefined && ambient !== '') return ambient
  throw new Error(
    `E2E worker ${String(index)} has no display at ${wanted}. ` +
      'Run scripts/e2e-displays.sh (the container entrypoint does) or set E2E_WORKERS=1.'
  )
}

// Scratch belongs to the profile: a relaunch must find what it staged, and the
// profile's removal takes it with it.
function scratchIn(profileDir: string): { TMPDIR: string; HOME: string } {
  const dirs = { TMPDIR: join(profileDir, 'tmp'), HOME: join(profileDir, 'home') }
  for (const dir of Object.values(dirs)) mkdirSync(dir, { recursive: true })
  return dirs
}

export const isX11 = process.platform === 'linux'

const definedEnv = (): Record<string, string> =>
  Object.fromEntries(
    Object.entries(process.env).filter((pair): pair is [string, string] => pair[1] !== undefined)
  )

// The ambient env spread first, so Playwright's own plumbing (PATH, NODE_*) survives.
export function workerEnv(profileDir: string): Record<string, string> {
  const env = { ...definedEnv(), ...scratchIn(profileDir) }
  if (isX11) return { ...env, DISPLAY: displayFor() }
  if (workerIndex() > 0)
    throw new Error('parallel E2E needs X11; run this platform with E2E_WORKERS=1')
  return env
}
