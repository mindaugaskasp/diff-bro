import { MAX_REQUEST_TEXT_CHARS } from '../../../Shared/Kernel/maxRequestTextChars'
import type { StoreName } from './StoreName'

// Three times MAX_SESSION_BYTES, the largest of the stores that are not a library.
const SMALL_STORE_CHARS = 16 * 1024 * 1024
const LIBRARIES: readonly StoreName[] = ['vault', 'snippets']

// The longest a store may be written: each write is flushed to disk in one
// blocking call.
export function storeCharLimit(name: StoreName): number {
  return LIBRARIES.includes(name) ? MAX_REQUEST_TEXT_CHARS : SMALL_STORE_CHARS
}
