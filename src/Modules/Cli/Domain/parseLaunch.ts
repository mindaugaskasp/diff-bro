import type { Launch } from './Command'
import { launchWords } from './launchWords'
import { parseBackup } from './parseBackup'
import { parseCompare } from './parseCompare'
import { parseCreate } from './parseCreate'
import { parseMerge } from './parseMerge'
import { parseOpen } from './parseOpen'
import type { Reading } from './Reading'
import { stringsOf } from './stringsOf'

interface Asked {
  readonly tail: readonly string[]
  readonly argv: unknown
  readonly reading: Reading
}

// A verb answers null when its own words are wrong, so the whole launch is
// reported as unknown rather than half accepted.
type Verb = (asked: Asked) => Launch | null

const compare: Verb = ({ tail, reading }) => parseCompare(tail, reading)
const difftool: Verb = ({ tail, reading }) => parseCompare(tail, reading, true)
const mergetool: Verb = ({ tail, reading }) => parseMerge(tail, reading)
const open: Verb = ({ tail, reading }) => parseOpen(tail, reading)
const backup: Verb = ({ tail, reading }) => parseBackup(tail, reading)
const create: Verb = ({ tail, argv, reading }) => parseCreate(tail[0], argv, reading.translate)
const mcp: Verb = ({ tail }) => (tail.length > 0 ? null : { command: { name: 'mcp' }, error: null })
const clipboard: Verb = ({ tail }) =>
  tail[0] === 'save' ? { command: { name: 'clipboard-save' }, error: null } : null
const help: Verb = ({ tail }) => ({
  command: { name: 'help', topic: tail[0] ?? null },
  error: null
})

// A Map, not an object: `diffbro toString` must not find a verb.
const VERBS: ReadonlyMap<string, Verb> = new Map(
  Object.entries({ compare, difftool, mergetool, open, backup, create, mcp, clipboard, help })
)

// The help switches read as Chromium's, so the words have lost them.
function isHelpAsked(argv: unknown): boolean {
  return stringsOf(argv).some((word) => word === '--help' || word === '-h')
}

// The one parser for both entry points: the argv of a cold launch and the argv
// a second launch forwards to the running app.
export function parseLaunch(argv: unknown, reading: Reading): Launch {
  const [verb, ...tail] = launchWords(argv)
  if (isHelpAsked(argv)) return { command: { name: 'help', topic: verb ?? null }, error: null }
  if (verb === undefined) return { command: null, error: null }
  const launch = VERBS.get(verb)?.({ tail, argv, reading })
  return launch ?? { command: null, error: `Unknown command: ${[verb, ...tail].join(' ')}` }
}
