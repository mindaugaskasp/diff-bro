interface Shown {
  readonly content: string
}

// Whether the comparison still shows the sample: a side emptied counts,
// a side holding something else does not.
export function isSampleOnScreen(
  sides: { readonly left: Shown | null; readonly right: Shown | null },
  files: readonly Shown[]
): boolean {
  return [sides.left, sides.right].every(
    (side, place) => side === null || side.content === files[place]?.content
  )
}
