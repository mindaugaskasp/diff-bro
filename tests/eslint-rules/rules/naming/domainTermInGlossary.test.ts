import { join } from 'node:path'
import { domainTermInGlossary } from '../../../../eslint-rules/rules/naming/domainTermInGlossary.ts'
import { runTypescript } from '../../ruleTesters.ts'

const options = [{ glossary: join(import.meta.dirname, '../../fixtures/glossary.md') }]
const DOMAIN_FILE = 'src/Modules/Vault/Domain/Subject.ts'

runTypescript('naming/domain-term-in-glossary', domainTermInGlossary, {
  valid: [
    { code: 'export class VaultEntry {}', filename: DOMAIN_FILE, options },
    { code: 'export class Audience {}', filename: DOMAIN_FILE, options },
    { code: 'export class ExpiryPolicy {}', filename: DOMAIN_FILE, options },
    { code: 'export class VaultLockedError extends Error {}', filename: DOMAIN_FILE, options },
    {
      code: 'export class Whatever {}',
      filename: 'src/Modules/Vault/Infrastructure/Subject.ts',
      options
    }
  ],
  invalid: [
    {
      code: 'export class EntryBundle {}',
      filename: DOMAIN_FILE,
      options,
      errors: [{ messageId: 'unknownTerm', data: { name: 'EntryBundle', term: 'entry bundle' } }]
    },
    {
      code: 'export class Vault {}',
      filename: DOMAIN_FILE,
      options,
      errors: [{ messageId: 'unknownTerm' }]
    }
  ]
})
