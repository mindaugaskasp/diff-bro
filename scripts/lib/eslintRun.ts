// Node's own binary against eslint's entry script, never `npx`: on Windows that is a .cmd
// execFile cannot spawn, and the failure surfaced as `JSON.parse(undefined)`.
import { packageBin } from './packageBin.ts'

export interface EslintRun {
  readonly config: string
  readonly targets: readonly string[]
}

export interface Command {
  readonly command: string
  readonly args: string[]
}

export function eslintJsonCommand({ config, targets }: EslintRun): Command {
  return {
    command: process.execPath,
    args: [packageBin('eslint'), '--no-config-lookup', '-c', config, '-f', 'json', ...targets]
  }
}
