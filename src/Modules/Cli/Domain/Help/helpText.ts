import { COMMANDS } from './commands'
import type { Translate } from '../Launch/Translate'
import { usageText } from './usageText'

export interface Help {
  readonly text: string
  // False for a topic no command has: the usage is printed, and the exit says so.
  readonly isKnown: boolean
}

// The catalogue holds the prose flush left; terminal layout is the printer's.
function indentedText(text: string): string {
  return text
    .split('\n')
    .map((line) => (line === '' ? line : `  ${line}`))
    .join('\n')
}

export function helpText(topic: string | null | undefined, translate: Translate): Help {
  if (topic === null || topic === undefined || topic === '') {
    return { text: usageText(translate), isKnown: true }
  }
  const command = COMMANDS.find((entry) => entry.topic === topic)
  if (!command) {
    const text = translate('cli.noHelpFor', { topic, usage: usageText(translate) })
    return { text, isKnown: false }
  }
  return {
    text: `${command.usage}\n\n${indentedText(translate(command.detailKey))}`,
    isKnown: true
  }
}
