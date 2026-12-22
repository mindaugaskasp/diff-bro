import type { Environment } from './Environment'
import type { Machine } from './Machine'

export interface AppsHost {
  // Asked each time: the home folder is the user's, not the app's.
  readonly machine: () => Machine
  readonly environment: () => Environment
  // Starts a program with arguments, never through a shell.
  readonly runProgram: (
    file: string,
    args: string[],
    options: { cwd: string; timeout: number; env: Environment }
  ) => Promise<unknown>
}
