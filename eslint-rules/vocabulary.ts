// The one file the naming rules read. A change needs maintainer sign-off (D15).

export const ROLE_SUFFIXES = {
  Service: ['Application'],
  Policy: ['Domain'],
  Validator: ['Domain', 'Contract'],
  Factory: ['Domain', 'Application'],
  Builder: ['Domain', 'Application'],
  Parser: ['Domain'],
  Formatter: ['Domain'],
  Repository: ['Infrastructure'],
  Gateway: ['Infrastructure'],
  Adapter: ['Infrastructure', 'Domain'],
  Handler: ['Infrastructure'],
  Command: ['Renderer', 'Application'],
  Error: ['Domain', 'Application', 'Infrastructure']
} as const

export const BANNED_SEGMENTS: readonly string[] = [
  'data',
  'info',
  'item',
  'obj',
  'object',
  'thing',
  'stuff',
  'tmp',
  'temp',
  'val',
  'value',
  'res',
  'result',
  'ret',
  'arr',
  'list',
  'str',
  'num',
  'cb',
  'manager',
  'helper',
  'util',
  'utils',
  'processor',
  'controller',
  'wrapper',
  'handle',
  'process',
  'do',
  'perform',
  'execute',
  'misc',
  'common',
  'base'
]

// Banned as a whole name or a leading segment only: `tabList` stands, `listTabs` and `list` do not.
export const LEADING_ONLY_SEGMENTS: readonly string[] = ['item', 'value', 'list', 'result']

export const BANNED_SEGMENT_EXCEPTIONS: readonly string[] = [
  'Result',
  'resultSchema',
  'ResultSchema'
]

// A member that keeps a banned name, by the type that declares it (D39).
export const BANNED_MEMBER_EXCEPTIONS: Readonly<Record<string, readonly string[]>> = {
  Result: ['value'],
  ResultSchema: ['value']
}

export const GET_ALLOWLIST: readonly string[] = ['getIdentity']

export const MIN_IDENTIFIER_LENGTH = 3
// Loop and coordinate names, then the idioms: an id, a Result's ok, vue-i18n's t,
// zod's z, node's fs, a comparator's a and b. Reviewed at the pilot checkpoint.
export const SHORT_NAME_ALLOWLIST: readonly string[] = [
  'i',
  'j',
  'x',
  'y',
  'id',
  'ok',
  't',
  'z',
  'fs',
  'a',
  'b'
]

export const QUESTION_PREFIXES: readonly string[] = ['is', 'has', 'can', 'should', 'will', 'may']

export const MUTATOR_PREFIXES: readonly string[] = [
  'set',
  'mark',
  'toggle',
  'add',
  'remove',
  'clear',
  'dismiss'
]

export const READER_PREFIXES: readonly string[] = ['read', 'find', 'list', 'to']

export const IO_VERBS: readonly string[] = ['fetch', 'load', 'read', 'write', 'save']

export const PURE_VERBS: readonly string[] = ['parse', 'build', 'format']

export const BARE_MODIFIERS: readonly string[] = [
  'finite',
  'same',
  'equal',
  'empty',
  'valid',
  'invalid',
  'visible',
  'hidden',
  'active',
  'ready',
  'dirty',
  'stale',
  'unique',
  'safe'
]

// One-word names ending in `ed` that are not past participles.
export const PARTICIPLE_LOOKALIKES: readonly string[] = [
  'need',
  'feed',
  'seed',
  'embed',
  'speed',
  'proceed',
  'exceed',
  'succeed',
  'shed'
]
