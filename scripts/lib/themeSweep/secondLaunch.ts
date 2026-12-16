import { type SpawnOptions, spawn } from 'node:child_process'
import { ELECTRON, MAIN } from './appPaths.ts'

const LAUNCH_WAIT_MS = 8000

export function launchEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  delete env['ELECTRON_RUN_AS_NODE']
  return env
}

// A second process hands its argv to the running app and exits; given up on after eight seconds.
export function launchAlongside(args: readonly string[], cwd?: string): Promise<void> {
  return new Promise((resolve) => {
    const options: SpawnOptions = { env: launchEnv(), stdio: 'ignore', cwd }
    const child = spawn(ELECTRON, [MAIN, ...args], options)
    child.on('exit', () => {
      resolve()
    })
    setTimeout(resolve, LAUNCH_WAIT_MS)
  })
}
