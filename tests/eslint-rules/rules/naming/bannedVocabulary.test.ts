import type { RuleTester } from 'eslint'
import { bannedVocabulary } from '../../../../eslint-rules/rules/naming/bannedVocabulary.ts'
import { runJavascript, runTypescript } from '../../ruleTesters.ts'

const bannedWord = (name: string, word: string): RuleTester.TestCaseError[] => [
  { messageId: 'banned', data: { name, word } }
]

runTypescript('naming/banned-vocabulary', bannedVocabulary, {
  valid: [
    'const selectedEntry = entries[0]',
    'const tabList: Tab[] = []',
    'const metadata = read()',
    'const id = 1; const ok = true',
    'const sorted = rows.sort((a, b) => a.rank - b.rank)',
    'function onOpen(_event: Event, path: string): void {}',
    'type Result<TOk> = TOk',
    'const resultSchema = build()',
    'type Result<TValue> = { readonly ok: true; readonly value: TValue }',
    'for (let i = 0; i < 3; i++) {}',
    'const point = { x: 1, y: 2 }; const { x, y } = point',
    "import { z } from 'zod'",
    'const payload = { data: 1, value: 2 }',
    'class VaultFileGateway { public open(): void {} }',
    { code: 'export const rows = 1', filename: 'src/Modules/Vault/Domain/VaultEntry.ts' }
  ],
  invalid: [
    { code: 'const data = read()', errors: bannedWord('data', 'data') },
    { code: 'const userInfo = read()', errors: bannedWord('userInfo', 'info') },
    { code: 'function handleClick(): void {}', errors: bannedWord('handleClick', 'handle') },
    { code: 'function open(value: string): void {}', errors: bannedWord('value', 'value') },
    { code: 'const listTabs = (): Tab[] => []', errors: bannedWord('listTabs', 'list') },
    { code: 'const { item } = row', errors: bannedWord('item', 'item') },
    { code: 'class VaultManager {}', errors: bannedWord('VaultManager', 'manager') },
    { code: 'interface Row { tmp: string }', errors: bannedWord('tmp', 'tmp') },
    { code: 'interface Row { value: string }', errors: bannedWord('value', 'value') },
    { code: 'class Rows { private readonly arr: Row[] = [] }', errors: bannedWord('arr', 'arr') },
    { code: 'class Rows { public process(): void {} }', errors: bannedWord('process', 'process') },
    { code: 'type EntryData = string', errors: bannedWord('EntryData', 'data') },
    { code: 'try { run() } catch (res) { stop() }', errors: bannedWord('res', 'res') },
    { code: 'const el = 1', errors: [{ messageId: 'tooShort' }] },
    { code: 'const rows = entries.map((e) => e.row)', errors: [{ messageId: 'tooShort' }] },
    {
      code: 'export const rows = 1',
      filename: 'src/Modules/Vault/Domain/vaultUtils.ts',
      errors: [{ messageId: 'bannedFile', data: { name: 'vaultUtils', word: 'utils' } }]
    }
  ]
})

runJavascript('naming/banned-vocabulary (untyped)', bannedVocabulary, {
  valid: ['const entry = load()'],
  invalid: [{ code: 'const result = load()', errors: bannedWord('result', 'result') }]
})
