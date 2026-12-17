import { NO_MATCH } from './noMatch'
import type { Searchable } from './Searchable'

const isText = (given: unknown): given is string | number =>
  typeof given === 'string' || typeof given === 'number'
const foldedText = (given: unknown): string =>
  isText(given) ? String(given).trim().toLowerCase() : ''

const hasTagWith = (row: Searchable | null | undefined, wanted: string): boolean =>
  [...(row?.tags ?? []), ...(row?.aliases ?? [])].some((tag) => foldedText(tag).includes(wanted))

// How well a row answers a query: 0 for a name that starts with it, 1 for a
// name that holds it, 2 for a tag or an alias, 3 for the language, NO_MATCH
// for none. An empty query scores every row 0, so a list keeps its order.
// Every search surface scores this way, so they agree on what a query finds.
export function matchScore(query: unknown, row: Searchable | null | undefined): number {
  const wanted = foldedText(query)
  const name = foldedText(row?.name)
  const bands = [
    wanted === '' || name.startsWith(wanted),
    name.includes(wanted),
    hasTagWith(row, wanted),
    foldedText(row?.lang).includes(wanted)
  ]
  const band = bands.indexOf(true)
  return band === -1 ? NO_MATCH : band
}
