import type { Result } from '../../../Shared/Kernel/Result'

export interface GitToolStatus {
  readonly isAvailable: boolean
  readonly isRegistered: boolean
}

// Diff Bro as git's difftool and mergetool: main asks the person and writes git's settings.
export interface GitTool {
  status: () => Promise<GitToolStatus | null>
  // A refusal is main's code, or the system's own message.
  turn: (isOn: boolean) => Promise<Result<null, string>>
}
