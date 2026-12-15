// How a row is painted, from outside the module.
export interface RowPaint {
  // Null for a tag with no colour of its own.
  readonly tagColor: (tag: string) => string | null
  // The icon of a snippet's kind, by the language it shows as.
  readonly iconOf: (lang: string) => string
  // The colour a reader picked for a snippet: its hex, and its name.
  readonly rowColorHex: (color: string | null | undefined) => string | null
  readonly rowColorId: (color: string | null | undefined) => string | null
  // How many tags a row shows before it says how many more.
  readonly tagsBeforeMore: number
}
