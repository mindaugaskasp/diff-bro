import type { ShareRecord } from './ShareRecord'

const timeOf = (sealedAt: unknown): number =>
  typeof sealedAt === 'number' && Number.isFinite(sealedAt) ? sealedAt : 0

function recordOf(kept: unknown): ShareRecord | null {
  if (typeof kept !== 'object' || kept === null) return null
  const fingerprint: unknown = Reflect.get(kept, 'fp')
  if (typeof fingerprint !== 'string' || fingerprint === '') return null
  return { fp: fingerprint, at: timeOf(Reflect.get(kept, 'at')) }
}

// The share records a store file holds, with whatever is not one left out.
export function shareRecords(kept: unknown): ShareRecord[] {
  const records = Array.isArray(kept) ? kept.map(recordOf) : []
  return records.filter((record) => record !== null)
}
