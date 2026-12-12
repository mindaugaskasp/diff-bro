// Whether a diff is still to be shown and opened at a moment.
export function isLive(diff: { readonly expiresAt: number | null }, now: number): boolean {
  return diff.expiresAt === null || diff.expiresAt > now
}
