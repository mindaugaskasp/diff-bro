import type { CLI } from './cli'

type Command = NonNullable<ReturnType<typeof CLI.parse>['command']>

// What this launch was asked to do, once the terminal has been asked anything
// it needed to be: the command, and where a typed draft was staged.
export interface ColdStart {
  readonly command: Command | null
  readonly draftPath: string | null
}
