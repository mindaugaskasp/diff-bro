import { recordOf } from '../Record/recordOf'

// What a saved row leads with: the format it was saved in, where it
// recorded one.
export function rowFormatKey(entry: unknown): string | null {
  const { format } = recordOf(entry)
  return typeof format === 'string' && format !== '' ? format : null
}
