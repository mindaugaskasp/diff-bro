import { protocol } from 'electron'
import { BUNDLE_SCHEME } from './bundleScheme'

// Before the app is ready: a standard, secure scheme gets an origin of its
// own, so 'self' in the pages' CSP means the bundle, and workers and fetch work.
export function registerBundleScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: BUNDLE_SCHEME.name,
      privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true }
    }
  ])
}
