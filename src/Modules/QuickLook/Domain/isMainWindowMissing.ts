// Whether the app runs with no main window. Counting windows is wrong:
// the launcher is kept warm, so on macOS, where closing the main window
// leaves the app alive, the count never comes back to none.
export function isMainWindowMissing(
  windows: readonly unknown[] | null | undefined,
  launcher: unknown
): boolean {
  return !(windows ?? []).some((window) => Boolean(window) && window !== launcher)
}
