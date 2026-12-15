import { singleExport } from '../../../../eslint-rules/rules/naming/singleExport.ts'
import { runTypescript } from '../../ruleTesters.ts'

const MODULE_FILE = 'src/Modules/Vault/Domain/Subject.ts'
const SEVERAL = [{ messageId: 'several' }]

runTypescript('naming/single-export', singleExport, {
  valid: [
    { code: 'export class VaultEntry {}', filename: MODULE_FILE },
    {
      code: 'export interface EntryShape { readonly name: string }\nexport type EntryId = string\nexport function entryOf(): void {}',
      filename: MODULE_FILE
    },
    {
      code: 'export const first = 1\nexport const second = 2',
      filename: 'src/Modules/Vault/index.ts'
    },
    {
      code: 'export const first = 1\nexport const second = 2',
      filename: 'src/Shared/Kernel/pair.ts'
    },
    {
      code: "export type { EntryId } from './EntryId'\nexport const first = 1",
      filename: MODULE_FILE
    }
  ],
  invalid: [
    {
      code: 'export const first = 1\nexport const second = 2',
      filename: MODULE_FILE,
      errors: SEVERAL
    },
    {
      code: 'export class VaultEntry {}\nexport function entryOf(): void {}',
      filename: MODULE_FILE,
      errors: SEVERAL
    },
    {
      code: 'const first = 1\nconst second = 2\nexport { first, second }',
      filename: MODULE_FILE,
      errors: SEVERAL
    },
    {
      code: 'export const first = 1, second = 2, third = 3',
      filename: MODULE_FILE,
      errors: [...SEVERAL, ...SEVERAL]
    }
  ]
})
