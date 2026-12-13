import { SYSTEM_THEME } from './systemTheme'

const groundOf = (isOsDark: boolean): string => (isOsDark ? 'dark' : 'light')

// The theme that shows for a choice: System is the ground the system
// asks for, and any other is itself.
export function resolveTheme(id: string, isOsDark: boolean): string {
  return id === SYSTEM_THEME ? groundOf(isOsDark) : id
}
