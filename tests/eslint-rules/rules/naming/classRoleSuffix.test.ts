import { classRoleSuffix } from '../../../../eslint-rules/rules/naming/classRoleSuffix.ts'
import { runTypescript } from '../../ruleTesters.ts'

const inLayer = (layer: string, code: string): { code: string; filename: string } => ({
  code,
  filename: `src/Modules/Vault/${layer}/Subject.ts`
})

runTypescript('naming/class-role-suffix', classRoleSuffix, {
  valid: [
    inLayer('Infrastructure', 'export class VaultFileGateway {}'),
    inLayer('Application', 'export class SaveEntryService {}'),
    inLayer('Domain', 'export class VaultEntry {}'),
    inLayer('Domain', 'export class ExpiryPolicy {}'),
    inLayer('Domain', 'export class VaultLockedError extends Error {}'),
    inLayer('Contract', 'export class EntryValidator {}'),
    { code: 'export class Anything {}', filename: 'src/Shared/Kernel/Anything.ts' },
    { code: 'export class Anything {}', filename: 'eslint-rules/support/Anything.ts' }
  ],
  invalid: [
    {
      ...inLayer('Infrastructure', 'export class VaultFiles {}'),
      errors: [{ messageId: 'missing' }]
    },
    { ...inLayer('Application', 'export class SaveEntry {}'), errors: [{ messageId: 'missing' }] },
    {
      ...inLayer('Domain', 'export class VaultFileGateway {}'),
      errors: [{ messageId: 'misplaced' }]
    },
    {
      ...inLayer('Infrastructure', 'export class SaveEntryService {}'),
      errors: [{ messageId: 'misplaced' }]
    },
    {
      ...inLayer('Renderer', 'export class EntryRepository {}'),
      errors: [{ messageId: 'misplaced' }]
    },
    { ...inLayer('Application', 'export class Service {}'), errors: [{ messageId: 'missing' }] }
  ]
})
