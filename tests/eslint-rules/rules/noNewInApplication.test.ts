import { noNewInApplication } from '../../../eslint-rules/rules/noNewInApplication.ts'
import { runTypescript } from '../ruleTesters.ts'

const APPLICATION_FILE = 'src/Modules/Vault/Application/SaveEntryService.ts'
const CONSTRUCTED = [{ messageId: 'constructed' }]

runTypescript('no-new-in-application', noNewInApplication, {
  valid: [
    {
      code: "import { VaultEntry } from '../Domain/VaultEntry'\nexport const entry = new VaultEntry()",
      filename: APPLICATION_FILE
    },
    {
      code: "import { VaultLockedError } from './VaultLockedError'\nthrow new VaultLockedError('locked')",
      filename: APPLICATION_FILE
    },
    { code: 'export const seen = new Map<string, number>()', filename: APPLICATION_FILE },
    { code: "throw new TypeError('no')", filename: APPLICATION_FILE },
    {
      code: "import { VaultFileGateway } from './VaultFileGateway'\nexport const files = new VaultFileGateway()",
      filename: 'src/Modules/Vault/Infrastructure/wiring.ts'
    }
  ],
  invalid: [
    {
      code: "import { VaultFileGateway } from '../Infrastructure/VaultFileGateway'\nexport const files = new VaultFileGateway()",
      filename: APPLICATION_FILE,
      errors: CONSTRUCTED
    },
    {
      code: "import { EntryIndexService } from './EntryIndexService'\nexport const index = new EntryIndexService()",
      filename: APPLICATION_FILE,
      errors: CONSTRUCTED
    },
    {
      code: 'class LocalCache {}\nexport const cache = new LocalCache()',
      filename: APPLICATION_FILE,
      errors: CONSTRUCTED
    },
    {
      code: 'export const made = new factories.Thing()',
      filename: APPLICATION_FILE,
      errors: CONSTRUCTED
    }
  ]
})
