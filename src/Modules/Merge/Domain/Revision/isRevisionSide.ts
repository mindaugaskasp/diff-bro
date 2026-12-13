import type { Revision } from './Revision'

// Whether a side of a comparison still has to be read out of a repository.
export function isRevisionSide(side: unknown): side is Revision {
  if (typeof side !== 'object' || side === null) return false
  return Boolean(Reflect.get(side, 'revision'))
}
