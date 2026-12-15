import { COMMANDS } from './commands'
import type { Translate } from '../Launch/Translate'

const COLUMN = Math.max(...COMMANDS.map((command) => command.usage.length)) + 3

export function usageText(translate: Translate): string {
  return [
    'diffbro — offline diff viewer',
    '',
    ...COMMANDS.map(
      (command) => `  ${command.usage.padEnd(COLUMN)}${translate(command.summaryKey)}`
    ),
    '',
    '  diffbro help <command> explains one of them.'
  ].join('\n')
}
