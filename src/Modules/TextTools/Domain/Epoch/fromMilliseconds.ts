import type { EpochUnit } from './EpochUnit'

const PER_SECOND = 1000

export function fromMilliseconds(milliseconds: number, unit: EpochUnit): number {
  return unit === 'seconds' ? Math.floor(milliseconds / PER_SECOND) : milliseconds
}
