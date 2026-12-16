import { existsSync, rmSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeXlsx } from '../makeXlsx.ts'

const FIXTURE_DIR = join(fileURLToPath(new URL('../../..', import.meta.url)), 'tests/data')

export const FIXTURES = {
  jsonBefore: join(FIXTURE_DIR, 'config-v1.json'),
  jsonAfter: join(FIXTURE_DIR, 'config-v2.json'),
  sheetBefore: join(FIXTURE_DIR, 'budget-2024.xlsx'),
  sheetAfter: join(FIXTURE_DIR, 'budget-2025.xlsx'),
  diagramBefore: join(FIXTURE_DIR, 'pipeline-v1.mmd'),
  diagramAfter: join(FIXTURE_DIR, 'pipeline-v2.mmd')
} as const

const GENERATED = [
  FIXTURES.sheetBefore,
  FIXTURES.sheetAfter,
  FIXTURES.diagramBefore,
  FIXTURES.diagramAfter
]

const DIAGRAM_BEFORE = `flowchart TD
  Ingest[Ingest] --> Validate{Valid?}
  Validate -- yes --> Transform[Transform]
  Validate -- no --> Reject[Reject]
  Transform --> Publish[Publish]`
const DIAGRAM_AFTER = `flowchart TD
  Ingest[Ingest] --> Validate{Valid?}
  Validate -- yes --> Enrich[Enrich]
  Enrich --> Transform[Transform]
  Validate -- no --> Quarantine[Quarantine]
  Transform --> Publish[Publish]`

const SHEET_BEFORE = makeXlsx([
  {
    name: 'Summary',
    rows: [
      ['Metric', 'Q2', 'Q3'],
      ['Revenue', 1180, 1245],
      ['Costs', 640, 690],
      ['Headcount', 42, 44]
    ]
  },
  {
    name: 'Regions',
    rows: [
      ['Region', 'Users', 'MRR'],
      ['EMEA', 9200, 74000],
      ['APAC', 6100, 48000],
      ['LATAM', 2100, 15000]
    ]
  }
])

// The inserted column is the point of the shot: without one the diff looks like it shifts every cell.
const SHEET_AFTER = makeXlsx([
  {
    name: 'Summary',
    rows: [
      ['Metric', 'Q2', 'Q2 forecast', 'Q3'],
      ['Revenue', 1180, 1200, 1310],
      ['Costs', 640, 650, 690],
      ['Headcount', 42, 42, 47],
      ['Runway (mo)', 18, 18, 21]
    ]
  },
  {
    name: 'Regions',
    rows: [
      ['Region', 'Users', 'MRR'],
      ['EMEA', 9200, 74000],
      ['APAC', 6800, 52000],
      ['NA', 3400, 29000]
    ]
  }
])

export async function writeSpreadsheetFixtures(): Promise<void> {
  await writeFile(FIXTURES.sheetBefore, SHEET_BEFORE)
  await writeFile(FIXTURES.sheetAfter, SHEET_AFTER)
}

export async function writeDiagramFixtures(): Promise<void> {
  await writeFile(FIXTURES.diagramBefore, DIAGRAM_BEFORE)
  await writeFile(FIXTURES.diagramAfter, DIAGRAM_AFTER)
}

export function removeFixtures(): void {
  for (const file of GENERATED) if (existsSync(file)) rmSync(file)
}
