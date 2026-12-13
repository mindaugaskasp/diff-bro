export interface NumericLimit {
  readonly default: number
  readonly min: number
  readonly max: number
}

// The limits that are one number each, read and set through one table.
// The height of a picture is in pixels of the screen, so that it covers
// as much on every display; past it a picture stops and says so.
export const NUMERIC_LIMITS = {
  maxSnippetSizeKb: { default: 512, min: 16, max: 8192 },
  maxExportHeightPx: { default: 8000, min: 1000, max: 12_000 }
} as const satisfies Readonly<Record<string, NumericLimit>>
