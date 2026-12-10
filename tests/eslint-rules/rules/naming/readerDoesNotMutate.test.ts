import { readerDoesNotMutate } from '../../../../eslint-rules/rules/naming/readerDoesNotMutate.ts'
import { runTypescript } from '../../ruleTesters.ts'

const MUTATES = [{ messageId: 'mutates' }]

runTypescript('naming/reader-does-not-mutate', readerDoesNotMutate, {
  valid: [
    'class Rows { public findRow(key: string): Row { const row = this.rows.get(key); return row } }',
    'class Rows { public setRow(row: Row): void { this.row = row } }',
    'class Rows { public listRows(): Row[] { let count = 0; count += 1; return this.rows } }',
    'function findRow(rows: Row[]): Row { rows.length = 0; return rows[0] }'
  ],
  invalid: [
    {
      code: 'class Rows { public findRow(key: string): Row { this.last = key; return this.row } }',
      errors: MUTATES
    },
    {
      code: 'class Rows { public listRows(): Row[] { this.reads++; return this.rows } }',
      errors: MUTATES
    },
    {
      code: 'class Rows { public toText(row: Row): string { row.seen = true; return row.text } }',
      errors: MUTATES
    },
    {
      code: 'class Rows { public isEmpty(): boolean { this.cache.checked = true; return true } }',
      errors: MUTATES
    },
    {
      code: 'class Rows { public get total(): number { this.reads += 1; return this.count } }',
      errors: MUTATES
    },
    {
      code: 'class Rows { public readRows(): Row[] { return this.rows.map((row) => { this.seen = row; return row }) } }',
      errors: MUTATES
    }
  ]
})
