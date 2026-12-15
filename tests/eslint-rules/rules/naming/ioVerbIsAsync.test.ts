import { ioVerbIsAsync } from '../../../../eslint-rules/rules/naming/ioVerbIsAsync.ts'
import { TYPED_SUBJECT, runTyped, runTypescript } from '../../ruleTesters.ts'

const SYNC_IO = [{ messageId: 'ioNotAsync' }]
const ASYNC_PURE = [{ messageId: 'pureIsAsync' }]

runTypescript('naming/io-verb-is-async', ioVerbIsAsync, {
  valid: [
    'async function loadVault(path: string): Promise<Vault> { return open(path) }',
    'function readTrusted(path: string): Promise<Key[]> { return keys(path) }',
    'function parseStructured(text: string): Tree { return tree(text) }',
    'function buildMenus(): Menu[] { return [] }',
    'function reader(): number { return 1 }'
  ],
  invalid: [
    { code: 'function loadVault(path: string): Vault { return open(path) }', errors: SYNC_IO },
    { code: 'class Keys { public saveKey(key: Key): void {} }', errors: SYNC_IO },
    { code: 'const fetchPeers = (): Peer[] => []', errors: SYNC_IO },
    {
      code: 'async function parseStructured(text: string): Promise<Tree> { return tree(text) }',
      errors: ASYNC_PURE
    },
    {
      code: 'function formatRow(row: Row): Promise<string> { return render(row) }',
      errors: ASYNC_PURE
    }
  ]
})

runTyped('naming/io-verb-is-async (type-aware)', ioVerbIsAsync, {
  valid: [
    {
      filename: TYPED_SUBJECT,
      code: "import type { Clock } from './Ports/Clock.ts'\nexport function readAge(clock: Clock): number { return clock.now() }"
    },
    {
      filename: TYPED_SUBJECT,
      code: "import type { Clock } from './Ports/Clock.ts'\nexport class AgeReader { public constructor(private readonly clock: Clock) {}\n public readAge(): number { return this.clock.now() } }"
    }
  ],
  invalid: [
    {
      filename: TYPED_SUBJECT,
      code: 'interface Stopwatch { now(): number }\nexport function readAge(clock: Stopwatch): number { return clock.now() }',
      errors: SYNC_IO
    },
    {
      filename: TYPED_SUBJECT,
      code: 'type Later = Promise<string>\nexport function formatAge(age: number): Later { return Promise.resolve(String(age)) }',
      errors: ASYNC_PURE
    }
  ]
})
