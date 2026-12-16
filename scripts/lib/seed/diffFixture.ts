import type { Sheet } from '../makeXlsx.ts'
import type { ComparisonSnapshot, DiffFixture, SeededDiff, TextSide } from './fixtureTypes.ts'

export const HOUR = 3600_000
export const DAY = 24 * HOUR
export const MINUTE = 60_000

interface NamedText {
  readonly name: string
  readonly content: string
}

interface NamedWorkbook {
  readonly name: string
  readonly sheets: readonly Sheet[]
}

const textSide = (side: NamedText): TextSide => ({
  path: null,
  name: side.name,
  content: side.content
})

export const textPair = (left: NamedText, right: NamedText): ComparisonSnapshot => ({
  mode: 'files',
  ['renderSideBySide']: true,
  ['ignoreTrimWhitespace']: false,
  left: textSide(left),
  right: textSide(right)
})

// A workbook side carries the grid the xlsx adapter reads, never a text stand-in.
export const sheetPair = (left: NamedWorkbook, right: NamedWorkbook): ComparisonSnapshot => ({
  mode: 'files',
  ['renderSideBySide']: true,
  ['ignoreTrimWhitespace']: false,
  left: { path: null, name: left.name, kind: 'spreadsheet', sheets: left.sheets },
  right: { path: null, name: right.name, kind: 'spreadsheet', sheets: right.sheets }
})

export const diffsAt = (now: number, fixtures: readonly DiffFixture[]): SeededDiff[] =>
  fixtures.map((fixture) => ({
    name: fixture.name,
    tags: fixture.tags,
    ...(fixture.favorite === true ? { ['favorite']: true } : {}),
    createdAt: now - fixture.age,
    expiresAt: fixture.expiresIn === null ? null : now + fixture.expiresIn,
    from: fixture.from,
    payload: fixture.payload
  }))
