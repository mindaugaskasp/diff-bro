import { BUNDLE_SCHEME } from '../Security/bundleScheme'

// A page of the bundle, by its file name, as the bundle scheme serves it.
export function bundleUrl(page: string, hash = ''): string {
  return `${BUNDLE_SCHEME.origin}/${page}${hash === '' ? '' : `#${hash}`}`
}
