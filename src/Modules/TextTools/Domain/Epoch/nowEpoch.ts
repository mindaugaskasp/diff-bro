import type { EpochUnit } from './EpochUnit'
import { fromMilliseconds } from './fromMilliseconds'

export function nowEpoch(unit: EpochUnit = 'seconds', moment = Date.now()): string {
  return String(fromMilliseconds(moment, unit))
}
