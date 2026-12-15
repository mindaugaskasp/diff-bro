import { constructorInjectsInterfaces } from '../../../eslint-rules/rules/constructorInjectsInterfaces.ts'
import { runTypescript } from '../ruleTesters.ts'

const APPLICATION_FILE = 'src/Modules/Vault/Application/SaveEntryService.ts'
const CONCRETE = [{ messageId: 'concrete' }]

runTypescript('constructor-injects-interfaces', constructorInjectsInterfaces, {
  valid: [
    {
      code: "import type { EntryStore } from '../Domain/EntryStore'\nimport type { Clock } from '../../../Shared/Ports/Clock'\nexport class SaveEntryService { public constructor(private readonly store: EntryStore, private readonly clock: Clock) {} }",
      filename: APPLICATION_FILE
    },
    {
      code: 'export class SaveEntryService { public constructor(private readonly limit: number) {} }',
      filename: APPLICATION_FILE
    },
    {
      code: "import { VaultFileGateway } from './VaultFileGateway'\nexport class VaultWiring { public constructor(private readonly files: VaultFileGateway) {} }",
      filename: 'src/Modules/Vault/Infrastructure/VaultWiring.ts'
    }
  ],
  invalid: [
    {
      code: "import { VaultFileGateway } from '../Infrastructure/VaultFileGateway'\nexport class SaveEntryService { public constructor(private readonly files: VaultFileGateway) {} }",
      filename: APPLICATION_FILE,
      errors: CONCRETE
    },
    {
      code: "import type { VaultFileGateway } from '../Infrastructure/VaultFileGateway'\nexport class SaveEntryService { public constructor(files: VaultFileGateway) { use(files) } }",
      filename: APPLICATION_FILE,
      errors: CONCRETE
    }
  ]
})
