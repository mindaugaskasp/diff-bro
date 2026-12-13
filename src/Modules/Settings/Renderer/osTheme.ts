const OS_DARK = '(prefers-color-scheme: dark)'

// A window with no media queries, as a test's is, asks for nothing.
function osQuery(): MediaQueryList | null {
  const media: unknown = Reflect.get(window, 'matchMedia')
  return typeof media === 'function' ? window.matchMedia(OS_DARK) : null
}

// What the system asks for, and word of it changing.
export const osTheme = {
  isDark: (): boolean => osQuery()?.matches ?? false,
  onChange(listener: () => void): void {
    osQuery()?.addEventListener('change', listener)
  }
}
