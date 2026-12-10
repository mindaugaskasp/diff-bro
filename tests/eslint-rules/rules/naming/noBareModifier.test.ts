import { noBareModifier } from '../../../../eslint-rules/rules/naming/noBareModifier.ts'
import { runTypescript } from '../../ruleTesters.ts'

const BARE = [{ messageId: 'bareModifier' }]

runTypescript('naming/no-bare-modifier', noBareModifier, {
  valid: [
    'function isFinite(count: number): boolean { return count < 9 }',
    'function sortRows(rows: Row[]): Row[] { return rows }',
    'function sortedRows(rows: Row[]): Row[] { return rows }',
    'function seed(count: number): number { return count }',
    'function embed(node: Node): void {}'
  ],
  invalid: [
    { code: 'function finite(count: number): boolean { return count < 9 }', errors: BARE },
    { code: 'const changed = (tab: Tab): boolean => tab.dirty', errors: BARE },
    { code: 'class Rows { public sorted(): Row[] { return [] } }', errors: BARE },
    { code: 'interface Tabs { skipped(tab: Tab): boolean }', errors: BARE }
  ]
})
