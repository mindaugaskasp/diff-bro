import type { CurlRefusal } from './CurlRefusal'

// Not the shell-quote package: it expands $VARS, and here anything a shell
// would act on is refused rather than interpreted.
const SHELL_SYNTAX = new Set(['|', '&', ';', '<', '>', '(', ')', '$', '`'])
const ESCAPED_IN_DOUBLE = new Set(['"', '\\', '$', '`'])
const BLANKS = new Set([' ', '\t', '\r'])
const COMMANDS = new Set(['curl', 'curl.exe'])

// One step through the text: a piece of a word, or a gap between words.
interface Step {
  readonly text: string
  readonly isGap: boolean
  readonly isNewline: boolean
  readonly next: number
}

const piece = (text: string, next: number): Step => ({ text, isGap: false, isNewline: false, next })
const gap = (next: number, isNewline = false): Step => ({ text: '', isGap: true, isNewline, next })

function singleQuoted(text: string, start: number): Step | CurlRefusal {
  const end = text.indexOf("'", start + 1)
  return end === -1 ? { error: 'unclosed-quote' } : piece(text.slice(start + 1, end), end + 1)
}

// Inside double quotes a backslash escapes only what a shell would let it.
function quotedCharAt(text: string, index: number): number {
  const isEscape = text.charAt(index) === '\\' && ESCAPED_IN_DOUBLE.has(text.charAt(index + 1))
  return isEscape ? index + 1 : index
}

function doubleQuoted(text: string, start: number): Step | CurlRefusal {
  let quoted = ''
  let index = start + 1
  while (index < text.length) {
    const char = text.charAt(index)
    if (char === '"') return piece(quoted, index + 1)
    if (char === '$' || char === '`') return { error: 'shell-syntax', char }
    index = quotedCharAt(text, index)
    quoted += text.charAt(index)
    index += 1
  }
  return { error: 'unclosed-quote' }
}

function gapAt(text: string, index: number, isInWord: boolean): Step | null {
  const char = text.charAt(index)
  if (BLANKS.has(char)) return gap(index + 1)
  if (char === '\n') return gap(index + 1, true)
  if (char !== '#' || isInWord) return null
  const end = text.indexOf('\n', index)
  return gap(end === -1 ? text.length : end)
}

function pieceAt(text: string, index: number): Step | CurlRefusal {
  const char = text.charAt(index)
  if (char === "'") return singleQuoted(text, index)
  if (char === '"') return doubleQuoted(text, index)
  if (char === '\\') return piece(text.charAt(index + 1), index + 2)
  if (SHELL_SYNTAX.has(char)) return { error: 'shell-syntax', char }
  return piece(char, index + 1)
}

// A word ends at a gap, and a command at the end of a line that held one.
function endWord(commands: string[][], word: string | null, isNewline: boolean): void {
  const current = commands.at(-1) ?? []
  if (word !== null) current.push(word)
  if (isNewline && current.length > 0) commands.push([])
}

function grown(word: string | null, text: string): string {
  return (word ?? '') + text
}

function commandsIn(text: string): string[][] | CurlRefusal {
  const commands: string[][] = [[]]
  let word: string | null = null
  let index = 0
  while (index < text.length) {
    const step: Step | CurlRefusal = gapAt(text, index, word !== null) ?? pieceAt(text, index)
    if ('error' in step) return step
    if (step.isGap) endWord(commands, word, step.isNewline)
    word = step.isGap ? null : grown(word, step.text)
    index = step.next
  }
  endWord(commands, word, false)
  return commands.filter((words) => words.length > 0)
}

function argsOf(words: readonly string[]): string[] | CurlRefusal {
  const isCurl = COMMANDS.has(words[0] ?? '') && words.length > 1
  return isCurl ? words.slice(1) : { error: 'not-curl' }
}

// A curl snippet as argv for the program itself, never a shell command line:
// one curl command, as pasted into a terminal, without `curl`.
export function curlArgs(code: string): string[] | CurlRefusal {
  const commands = commandsIn(code.replaceAll(/\\\r?\n/g, ' '))
  if (!Array.isArray(commands)) return commands
  return commands.length > 1 ? { error: 'several-commands' } : argsOf(commands[0] ?? [])
}
