interface IconBar {
  readonly ids: readonly string[]
  // One icon control and its gap.
  readonly unit: number
  // The measured width of the labelled ones.
  readonly labelled: Readonly<Record<string, number>>
}

// What each action costs in a bar of icons: a unit, or a labelled one's
// measurement once it has one.
export function iconBarWidths({ ids, unit, labelled }: IconBar): Record<string, number> {
  return Object.fromEntries(ids.map((id) => [id, labelled[id] ?? unit]))
}
