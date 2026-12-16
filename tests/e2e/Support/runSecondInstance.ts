import { spawn } from 'node:child_process'
import { ELECTRON_BINARY, MAIN_ENTRY, launchEnv } from './secondLaunch.ts'

// A second launch against the same profile, the way a terminal hands the app a command.
export function runSecondInstance(
  profileDir: string,
  cwd: string,
  args: readonly string[]
): Promise<void> {
  return new Promise((resolve) => {
    const launched = spawn(
      ELECTRON_BINARY,
      [MAIN_ENTRY, `--user-data-dir=${profileDir}`, ...args],
      { cwd, env: launchEnv(profileDir), stdio: 'ignore' }
    )
    launched.on('exit', () => {
      resolve()
    })
    setTimeout(resolve, 8000)
  })
}
