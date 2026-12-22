import type { ChildProcesses } from './ChildProcesses'

export interface RunnerHost extends ChildProcesses {
  readonly platform: string
}
