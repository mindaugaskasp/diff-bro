import { MAX_TAB_NAME } from './maxTabName'

// Letters of any script and never only the Latin ones: a name in any
// language must stay writable.
const NOT_OF_A_NAME = /[^\p{L}\p{M}\p{N}_ -]+/gu

// A name a reader typed, tidied and cut to length.
export function cleanTabName(name: unknown): string {
  return (typeof name === 'string' ? name : '')
    .replaceAll(NOT_OF_A_NAME, '')
    .replaceAll(/\s+/gu, ' ')
    .trim()
    .slice(0, MAX_TAB_NAME)
}
