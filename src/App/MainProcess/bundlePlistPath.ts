import { posix } from 'node:path'

// The bundle's Info.plist from its executable, Contents/MacOS/<name>. A
// macOS path, posix also on the Windows runner that tests it.
export function bundlePlistPath(execPath: string): string {
  return posix.join(posix.dirname(execPath), '..', 'Info.plist')
}
