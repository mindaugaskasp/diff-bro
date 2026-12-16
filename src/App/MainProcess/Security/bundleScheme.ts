// The pages are served from this scheme, never from file://, so a page's own
// origin is the bundle and not every file on the disk.
export const BUNDLE_SCHEME = { name: 'diffbro', origin: 'diffbro://bundle' } as const
