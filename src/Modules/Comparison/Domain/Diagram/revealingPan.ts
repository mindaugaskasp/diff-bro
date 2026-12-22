interface Edges {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

const middle = (near: number, far: number): number => (near + far) / 2

// How far a stage's drawing moves to centre a part of it: nowhere, for a part in sight.
export function revealingPan(part: Edges, stage: Edges): { x: number; y: number } {
  const isAcross = part.left >= stage.left && part.right <= stage.right
  const isDown = part.top >= stage.top && part.bottom <= stage.bottom
  if (isAcross && isDown) return { x: 0, y: 0 }
  return {
    x: middle(stage.left, stage.right) - middle(part.left, part.right),
    y: middle(stage.top, stage.bottom) - middle(part.top, part.bottom)
  }
}
