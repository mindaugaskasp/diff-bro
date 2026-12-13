type Fields = Readonly<Record<string, unknown>>

export interface ProposedSides {
  readonly left: string
  readonly right: string
  // The left side carries the proposal's name.
  readonly leftName: string
}

const textOf = (given: unknown): string => (typeof given === 'string' ? given : '')

// A proposal's body, as the two pasted sides of a comparison.
export function proposedSides(body: Fields): ProposedSides {
  return {
    left: textOf(body['left']),
    right: textOf(body['right']),
    leftName: textOf(body['name'])
  }
}
