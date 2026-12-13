const VERSION = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/
const SHORT_VERSION = /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]*)<\/string>/

export function bundleVersionOf(xml: string): string | null {
  const version = SHORT_VERSION.exec(xml)?.[1]
  return version && VERSION.test(version) ? version : null
}
