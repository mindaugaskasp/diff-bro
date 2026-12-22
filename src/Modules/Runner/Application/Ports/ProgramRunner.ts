import type { RunControl } from './RunControl'
import type { Spawning } from './Spawning'
// The one place a program is started: no shell, a fixed argv, the code on stdin.
export interface ProgramRunner {
  start(spawning: Spawning): RunControl
  // What a program prints when asked its version, or null when it fails.
  versionOutput(exe: string): Promise<string | null>
}
