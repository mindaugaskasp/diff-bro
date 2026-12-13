interface Side {
  readonly content?: unknown
}

// Whether the comparison still shows the sample: a side emptied counts,
// a side holding something else does not.
export function isSampleOnScreen(
  sides: { readonly left: Side | null; readonly right: Side | null },
  files: readonly { readonly content: string }[]
): boolean {
  return [sides.left, sides.right].every(
    (side, place) => side === null || side.content === files[place]?.content
  )
}
