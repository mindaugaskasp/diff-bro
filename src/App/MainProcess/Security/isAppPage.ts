import { BUNDLE_SCHEME } from './bundleScheme'

// Node gives a scheme it does not know no origin, so the two halves are joined.
function originOf(url: string): string | null {
  if (!URL.canParse(url)) return null
  const { protocol, host } = new URL(url)
  return `${protocol}//${host}`
}

// A page of the bundle, or of the dev server while one is served.
export function isAppPage(url: string, served: string | undefined): boolean {
  const origin = originOf(url)
  if (origin === null) return false
  if (origin === BUNDLE_SCHEME.origin) return true
  return served !== undefined && served !== '' && origin === originOf(served)
}
