// The login item launches with --hidden, so signing in throws no window at
// the person.
export function shouldStartHidden(argv: readonly string[] | null | undefined): boolean {
  return (argv ?? []).includes('--hidden')
}
