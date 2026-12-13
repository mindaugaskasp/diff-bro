export interface FileTypeLimit {
  readonly labelKey: string
  readonly default: number
  // The most it may be set to, in megabytes.
  readonly cap: number
}

// The size past which a file of each kind is asked about before it is
// loaded. Main holds the same table.
export const FILE_TYPE_LIMITS: Readonly<Record<string, FileTypeLimit>> = {
  text: { labelKey: 'settingsLimits.kind.text', default: 10, cap: 200 },
  spreadsheet: { labelKey: 'settingsLimits.kind.spreadsheet', default: 25, cap: 100 }
}
