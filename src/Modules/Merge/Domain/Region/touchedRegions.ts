// The regions that no longer read as they did when they were last settled,
// and are not answered yet. Typing inside a conflict is an answer.
export function touchedRegions(
  ...[regions, current, settled]: [
    readonly { readonly isResolved: boolean }[],
    readonly string[],
    readonly string[]
  ]
): number[] {
  return regions.flatMap((region, index) =>
    region.isResolved || current[index] === settled[index] ? [] : [index]
  )
}
