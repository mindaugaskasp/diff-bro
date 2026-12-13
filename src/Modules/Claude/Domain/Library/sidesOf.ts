interface Side {
  readonly name: string
  readonly text: string
}

export interface Sides {
  readonly left: Side
  readonly right: Side
}

type Fields = Readonly<Record<string, unknown>>

const textOf = (given: unknown): string =>
  typeof given === 'string' || typeof given === 'number' ? String(given) : ''

function fieldsOf(found: unknown): Fields {
  return typeof found === 'object' && found !== null ? { ...found } : {}
}

function fileSide(file: Fields): Side | null {
  const content = file['content']
  if (content === null || content === undefined) return null
  return { name: textOf(file['name']), text: textOf(content) }
}

// A saved comparison holds two files, or two pasted texts with their names.
export function sidesOf(payload: unknown): Sides {
  const saved = fieldsOf(payload)
  const isPaste = saved['mode'] === 'paste'
  const pastedSide = (side: 'Left' | 'Right'): Side => ({
    name: textOf(saved[`paste${side}Name`]),
    text: textOf(saved[`paste${side}`])
  })
  return {
    left: (isPaste ? null : fileSide(fieldsOf(saved['left']))) ?? pastedSide('Left'),
    right: (isPaste ? null : fileSide(fieldsOf(saved['right']))) ?? pastedSide('Right')
  }
}
