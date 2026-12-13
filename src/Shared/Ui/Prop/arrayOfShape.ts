import { shapeCheck } from './shapeCheck'

// Every entry of an array prop must have the same fields.
export function arrayOfShape(...keys: readonly string[]): (candidate: unknown) => boolean {
  const isShaped = shapeCheck(...keys)
  return (candidate) => Array.isArray(candidate) && candidate.every(isShaped)
}
