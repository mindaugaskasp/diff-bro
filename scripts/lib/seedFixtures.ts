// The demo library the screenshots and the local seed share, in the stores' persisted shape.
import { BUDGET_2024, BUDGET_2025 } from './seed/budgetSheets.ts'
import { DAY, HOUR, MINUTE, diffsAt, sheetPair, textPair } from './seed/diffFixture.ts'
import type { DiffFixture, SeededDiff } from './seed/fixtureTypes.ts'

export { SNIPPETS } from './seed/demoSnippets.ts'

const SAVED: readonly DiffFixture[] = [
  {
    name: 'Staging vs prod config',
    tags: ['json', 'config'],
    ['favorite']: true,
    age: 2 * HOUR,
    expiresIn: null,
    from: null,
    payload: textPair(
      { name: 'staging.json', content: '{\n  "replicas": 2,\n  "debug": true\n}' },
      { name: 'prod.json', content: '{\n  "replicas": 6,\n  "debug": false\n}' }
    )
  },
  {
    name: 'pom.xml dependency bump',
    tags: ['xml', 'backend'],
    age: 5 * HOUR,
    expiresIn: 20 * HOUR,
    from: null,
    payload: textPair(
      { name: 'pom-before.xml', content: '<version>3.4.0</version>' },
      { name: 'pom-after.xml', content: '<version>3.5.0</version>' }
    )
  },
  {
    name: 'Release notes 3.4 → 3.5',
    tags: ['release'],
    age: 26 * HOUR,
    expiresIn: null,
    from: null,
    payload: textPair(
      { name: 'notes-3.4.txt', content: 'Bug fixes and polish.' },
      { name: 'notes-3.5.txt', content: 'Quick look-up, nine themes, spreadsheet diff.' }
    )
  },
  {
    name: 'Q3 budget workbook',
    tags: ['excel', 'finance'],
    age: 3 * DAY,
    expiresIn: null,
    from: null,
    payload: sheetPair(
      { name: 'budget-2024.xlsx', sheets: BUDGET_2024 },
      { name: 'budget-2025.xlsx', sheets: BUDGET_2025 }
    )
  }
]

// From a sender; the store tags these "imported".
const EXTERNAL: readonly DiffFixture[] = [
  {
    name: 'Prod config drift',
    tags: ['json', 'imported', 'infra'],
    age: 40 * MINUTE,
    expiresIn: 7 * HOUR,
    from: 'Alice — MacBook',
    payload: textPair(
      { name: 'expected.json', content: '{\n  "timeout": 30\n}' },
      { name: 'actual.json', content: '{\n  "timeout": 5\n}' }
    )
  },
  {
    name: 'Feature flags review',
    tags: ['json', 'imported'],
    ['favorite']: true,
    age: 90 * MINUTE,
    expiresIn: 22 * HOUR,
    from: 'Bob — workstation',
    payload: textPair(
      { name: 'flags-main.json', content: '{\n  "beta": false\n}' },
      { name: 'flags-branch.json', content: '{\n  "beta": true\n}' }
    )
  },
  {
    name: 'API schema v2 vs v3',
    tags: ['json', 'imported', 'api'],
    age: 6 * HOUR,
    expiresIn: 12 * HOUR,
    from: 'Carol — laptop',
    payload: textPair(
      { name: 'schema-v2.json', content: '{\n  "id": "int"\n}' },
      { name: 'schema-v3.json', content: '{\n  "id": "uuid"\n}' }
    )
  }
]

export const savedDiffs = (now: number): SeededDiff[] => diffsAt(now, SAVED)

export const externalDiffs = (now: number): SeededDiff[] => diffsAt(now, EXTERNAL)
