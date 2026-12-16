import type { Sheet } from '../makeXlsx.ts'

// The persisted shapes of the snippet and vault stores; the bracketed keys are the store's names.

export interface SnippetFixture {
  readonly name: string
  readonly language: string
  readonly tags: readonly string[]
  readonly ['favorite']?: boolean
  readonly ['secret']?: boolean
  readonly content: string
}

export interface TextSide {
  readonly path: null
  readonly name: string
  readonly content: string
}

interface SheetSide {
  readonly path: null
  readonly name: string
  readonly kind: 'spreadsheet'
  readonly sheets: readonly Sheet[]
}

export interface ComparisonSnapshot {
  readonly mode: 'files'
  readonly ['renderSideBySide']: boolean
  readonly ['ignoreTrimWhitespace']: boolean
  readonly left: TextSide | SheetSide
  readonly right: TextSide | SheetSide
}

export interface SeededDiff {
  readonly name: string
  readonly tags: readonly string[]
  readonly ['favorite']?: boolean
  readonly createdAt: number
  readonly expiresAt: number | null
  readonly from: string | null
  readonly payload: ComparisonSnapshot
}

// A diff relative to the moment it is seeded: how long ago it was made, and when it expires.
export interface DiffFixture {
  readonly name: string
  readonly tags: readonly string[]
  readonly ['favorite']?: boolean
  readonly age: number
  readonly expiresIn: number | null
  readonly from: string | null
  readonly payload: ComparisonSnapshot
}
