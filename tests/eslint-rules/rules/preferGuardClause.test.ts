import { preferGuardClause } from '../../../eslint-rules/rules/preferGuardClause.ts'
import { runTypescript } from '../ruleTesters.ts'

const WRAPPED = [{ messageId: 'wrapped' }]

runTypescript('prefer-guard-clause', preferGuardClause, {
  valid: [
    'function save(entry: Entry): void { if (!entry.dirty) return; write(entry); mark(entry) }',
    'function save(entry: Entry): void { if (entry.dirty) write(entry) }',
    'function save(entry: Entry): void { if (entry.dirty) { write(entry) } }',
    'function save(entry: Entry): void { if (entry.dirty) { write(entry); mark(entry) } else { skip(entry) } }',
    'const total = (rows: Row[]): number => rows.length'
  ],
  invalid: [
    {
      code: 'function save(entry: Entry): void { if (entry.dirty) { write(entry); mark(entry) } }',
      errors: WRAPPED
    },
    {
      code: 'const save = (entry: Entry): void => { if (entry.dirty) { write(entry); mark(entry) } }',
      errors: WRAPPED
    },
    {
      code: 'class Vault { public save(entry: Entry): void { if (entry.dirty) { write(entry); mark(entry) } } }',
      errors: WRAPPED
    }
  ]
})
