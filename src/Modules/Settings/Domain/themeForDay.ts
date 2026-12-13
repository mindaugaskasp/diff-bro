import { THEMES } from './themes'

const HASH_MULTIPLIER = 31
const UINT32 = 2 ** 32

// One theme for the whole of a day, by its date where the app runs: it
// changes at midnight and at no other time.
export function themeForDay(day: Date = new Date()): string {
  const key = [day.getFullYear(), day.getMonth(), day.getDate()].join('-')
  const codes = [...Array.from({ length: key.length }).keys()].map((place) => key.charCodeAt(place))
  const hash = codes.reduce((sum, code) => (sum * HASH_MULTIPLIER + code) % UINT32, 0)
  const turn = hash % THEMES.length
  return THEMES.reduce((picked, theme, place) => (place === turn ? theme.id : picked), '')
}
