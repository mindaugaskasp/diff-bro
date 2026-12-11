import type { Launch, SnippetFlags } from './Command'
import type { Translate } from './Translate'

const FLAGS = new Set(['--name', '--syntax', '--tag'])
const REPEATABLE = '--tag'

interface Given {
  readonly flag: string
  // Empty when the flag was given none.
  readonly text: string
  // How many words the flag and its text took.
  readonly span: number
}

function isOurFlag(word: string): boolean {
  return FLAGS.has(word.split('=')[0] ?? '')
}

function givenAt(words: readonly string[], index: number): Given {
  const [flag = '', inline] = (words[index] ?? '').split(/=(.*)/s)
  if (!isOurFlag(flag)) return { flag: '', text: '', span: 1 }
  if (inline !== undefined) return { flag, text: inline, span: 1 }
  return { flag, text: words[index + 1] ?? '', span: 2 }
}

function isGivenTwice(flags: SnippetFlags, flag: string): boolean {
  if (flag === '--name') return flags.name !== undefined
  return flag === '--syntax' && flags.syntax !== undefined
}

// A flag whose text is missing, empty or another flag is refused: swallowing
// the next word named a snippet "--syntax" and dropped what followed it.
function faultOf(flags: SnippetFlags, { flag, text }: Given): string | null {
  if (text === '' || isOurFlag(text)) return 'cliPrompt.flagNeedsValue'
  return isGivenTwice(flags, flag) ? 'cliPrompt.flagTwice' : null
}

function withFlag(flags: SnippetFlags, { flag, text }: Given): SnippetFlags {
  if (flag === REPEATABLE) return { ...flags, tag: [...(flags.tag ?? []), text] }
  return flag === '--name' ? { ...flags, name: text } : { ...flags, syntax: text }
}

export function parseSnippetFlags(words: readonly string[], translate: Translate): Launch {
  let flags: SnippetFlags = {}
  let index = 0
  while (index < words.length) {
    const given = givenAt(words, index)
    index += given.span
    if (given.flag === '') continue
    const fault = faultOf(flags, given)
    if (fault !== null) return { command: null, error: translate(fault, { flag: given.flag }) }
    flags = withFlag(flags, given)
  }
  return { command: { name: 'new-snippet', flags }, error: null }
}
