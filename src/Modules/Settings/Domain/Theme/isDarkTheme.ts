import { THEMES } from './themes'

export function isDarkTheme(id: unknown): boolean {
  return THEMES.some((theme) => theme.id === id && theme.dark)
}
