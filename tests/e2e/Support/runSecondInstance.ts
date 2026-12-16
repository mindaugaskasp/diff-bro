import { spawn } from 'node:child_process'
import { ELECTRON_BINARY, MAIN_ENTRY, launchEnv } from './secondLaunch.ts'

// A second launch hands its argv to the running app and exits at once.
const HAND_OFF_MS = 8000

// A second launch against the same profile, the way a terminal hands the app a command.
// One still running after the hand-off window never reached the first: that fails the test.
export function runSecondInstance(
  profileDir: string,
  cwd: string,
  args: readonly string[]
): Promise<void> {
  return new Promise((resolve, reject) => {
    const launched = spawn(
      ELECTRON_BINARY,
      [MAIN_ENTRY, `--user-data-dir=${profileDir}`, ...args],
      { cwd, env: launchEnv(profileDir), stdio: 'ignore' }
    )
    const timer = setTimeout(() => {
      launched.kill()
      reject(
        new Error(
          `the second launch (${args.join(' ')}) did not exit within ${String(HAND_OFF_MS)} ms`
        )
      )
    }, HAND_OFF_MS)
    launched.on('exit', () => {
      clearTimeout(timer)
      resolve()
    })
  })
}
