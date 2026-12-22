import type { Translate } from './Translate'
import type { Launch } from './Launch'
import type { SnippetFlags } from './SnippetFlags'

const FLAGS = new Set(['--name', '--syntax', '--tag'])
const REPEATABLE = '--tag'

interface Given {
  readonly flag: string
  // Empty when the flag was given none.
  readonly text: string
}

const NOT_OURS: Given = { flag: '', text: '' }

const flagOf = (word: string): string => word.replace(/=.*/s, '')

function isOurFlag(word: string): boolean {
  return FLAGS.has(flagOf(word))
}

// A flag without inline text takes the word after it from the same walk.
function givenOf(word: string, rest: Iterator<string>): Given {
  const flag = flagOf(word)
  if (!FLAGS.has(flag)) return NOT_OURS
  if (flag !== word) return { flag, text: word.slice(flag.length + 1) }
  const next = rest.next()
  return { flag, text: next.done === true ? '' : next.value }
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
  const walk = words.values()
  for (const word of walk) {
    const given = givenOf(word, walk)
    if (given.flag === '') continue
    const fault = faultOf(flags, given)
    if (fault !== null) return { command: null, error: translate(fault, { flag: given.flag }) }
    flags = withFlag(flags, given)
  }
  return { command: { name: 'new-snippet', flags }, error: null }
}
