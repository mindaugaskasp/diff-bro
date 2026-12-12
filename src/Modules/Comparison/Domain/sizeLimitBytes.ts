const MEGABYTE = 1024 * 1024

// Main holds these beside the window's own: a settings file edited by hand
// must not wedge the app.
const TYPE_LIMITS: Readonly<Record<string, { readonly fallback: number; readonly cap: number }>> = {
  text: { fallback: 10, cap: 200 },
  spreadsheet: { fallback: 25, cap: 100 }
}

// The size past which the person is asked first: what they set, floored at
// one megabyte and capped, or the default for the file type.
export function sizeLimitBytes(fileType: 'text' | 'spreadsheet', configured: unknown): number {
  const { fallback, cap } = TYPE_LIMITS[fileType] ?? { fallback: 10, cap: 200 }
  const megabytes = Number(configured)
  const isSet = Number.isFinite(megabytes) && megabytes >= 1
  return (isSet ? Math.min(megabytes, cap) : fallback) * MEGABYTE
}
