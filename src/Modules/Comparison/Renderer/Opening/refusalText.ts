import { t } from '../../../../Shared/Ui/Locale/t'
import type { LoadedSide } from '../ComparisonStore/ComparisonState'

const REFUSALS: ReadonlyMap<string, string> = new Map([
  ['binary', 'diffNotices.binaryFile'],
  ['xlsx', 'diffNotices.badSpreadsheet'],
  ['unreadable', 'diffNotices.unreadableFile']
])

// What to say of a file main could not serve as text, or null where it
// has no wording: a path main refused is no file, and nothing is said.
export function refusalText(file: LoadedSide): string | null {
  const key = REFUSALS.get(file.error ?? '')
  return key === undefined ? null : t(key, { name: file.name, why: file.message ?? '' })
}
