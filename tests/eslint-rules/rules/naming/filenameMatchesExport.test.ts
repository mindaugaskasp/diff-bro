import { filenameMatchesExport } from '../../../../eslint-rules/rules/naming/filenameMatchesExport.ts'
import { runTypescript } from '../../ruleTesters.ts'

const fileNamed = (file: string, code: string): { code: string; filename: string } => ({
  code,
  filename: `src/Modules/Vault/Domain/${file}`
})

runTypescript('naming/filename-matches-export', filenameMatchesExport, {
  valid: [
    fileNamed('VaultEntry.ts', 'export class VaultEntry {}'),
    fileNamed('EntryId.ts', 'export type EntryId = string'),
    fileNamed('entryOf.ts', 'export function entryOf(): void {}'),
    fileNamed('entryOf.ts', 'export const entryOf = (): void => {}'),
    fileNamed(
      'entryOf.ts',
      'export interface EntryShape { name: string }\nexport function entryOf(): void {}'
    ),
    fileNamed('SaveEntryChannel.ts', 'export const saveEntryChannel = defineChannel({})'),
    fileNamed('DigestsSchema.ts', 'export const DigestsSchema = z.object({})'),
    fileNamed('channels.ts', 'export const CHANNELS = []'),
    fileNamed('maxKeepHours.ts', 'export const MAX_KEEP_HOURS = 168'),
    fileNamed('index.ts', 'export function vaultRoutes(): void {}'),
    fileNamed('pair.ts', 'export const first = 1\nexport const second = 2'),
    fileNamed('z.ts', "import { z } from 'zod'\nexport { z }")
  ],
  invalid: [
    { ...fileNamed('Entry.ts', 'export class VaultEntry {}'), errors: [{ messageId: 'mismatch' }] },
    {
      ...fileNamed('helpers.ts', 'export function entryOf(): void {}'),
      errors: [{ messageId: 'mismatch' }]
    },
    {
      ...fileNamed('Shapes.ts', 'export interface EntryShape { name: string }'),
      errors: [{ messageId: 'mismatch' }]
    },
    {
      ...fileNamed('vaultEntry.ts', 'export class VaultEntry {}'),
      errors: [{ messageId: 'casing' }]
    },
    {
      ...fileNamed('EntryOf.ts', 'export function entryOf(): void {}'),
      errors: [{ messageId: 'casing' }]
    },
    {
      ...fileNamed('entryId.ts', 'export type EntryId = string'),
      errors: [{ messageId: 'casing' }]
    }
  ]
})
