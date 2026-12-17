import type { TabLike } from '../Tab/DiffTab'
import { tabLabel } from './tabLabel'

const PAIR_WITH_ONE_EXTENSION =
  /^(?<left>[^↔]+)\.(?<extension>[\p{L}\p{N}]+) ↔ (?<right>[^↔]+\.\k<extension>)$/u

const isTyped = (tab: TabLike): boolean => tab?.customTitle !== undefined && tab.customTitle !== ''

export function shortTabLabel(tab: TabLike): string {
  const label = tabLabel(tab)
  return isTyped(tab) ? label : label.replace(PAIR_WITH_ONE_EXTENSION, '$<left> ↔ $<right>')
}
