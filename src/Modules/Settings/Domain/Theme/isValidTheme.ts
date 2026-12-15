import { THEMES } from './themes'

export function isValidTheme(id: unknown): id is string {
  return THEMES.some((theme) => theme.id === id)
}
