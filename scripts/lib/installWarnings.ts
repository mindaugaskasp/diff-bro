// The allowlist and the matching, split from the CLI so the list is testable without an install.
import { z } from '../../src/Shared/Kernel/z.ts'

// Each entry is a substring matched against a warning line. All are DEV or
// BUILD-TIME-ONLY transitives: nothing here is reachable from the packaged app.
export const ACKNOWLEDGED: readonly string[] = [
  // electron-builder's native-rebuild toolchain (@electron/rebuild → node-gyp);
  // the app ships no native modules, so none of it runs at app runtime.
  'rimraf@2',
  'inflight@1.0.6',
  'glob@7',
  // @intlify/eslint-plugin-vue-i18n 4.5.1, the latest, needs glob@^10; an override
  // would force a breaking major into someone else's lint-only tool.
  'glob@10'
]

export const PackageLockSchema = z.object({
  packages: z.record(z.string(), z.looseObject({ version: z.string().optional() })).optional()
})
export type PackageLock = z.infer<typeof PackageLockSchema>

interface Acknowledgement {
  readonly name: string
  readonly version: string | undefined
}

const NODE_MODULES = 'node_modules/'

const isWarning = (line: string): boolean =>
  /npm warn deprecated/i.test(line) || /EBADENGINE/i.test(line)

export const warningLines = (log: string | null): string[] =>
  (log ?? '').split(/\r?\n/).filter(isWarning)

export const unexpectedWarnings = (log: string | null): string[] =>
  warningLines(log).filter((line) => !ACKNOWLEDGED.some((entry) => line.includes(entry)))

// `name`, `name@major` or `name@exact` — scoped names keep their leading @.
function parseEntry(entry: string): Acknowledgement {
  const separator = entry.lastIndexOf('@')
  if (separator <= 0) return { name: entry, version: undefined }
  return { name: entry.slice(0, separator), version: entry.slice(separator + 1) }
}

const isCovered = (version: string, prefix: string | undefined): boolean =>
  prefix === undefined || version === prefix || version.startsWith(`${prefix}.`)

// The root entry has no node_modules/ in its path.
function packageNameOf(path: string): string | undefined {
  const start = path.lastIndexOf(NODE_MODULES)
  return start === -1 ? undefined : path.slice(start + NODE_MODULES.length)
}

const packagesOf = (lock: PackageLock | null): NonNullable<PackageLock['packages']> =>
  lock?.packages ?? {}

export function installedFromLock(lock: PackageLock | null): Map<string, string[]> {
  const found = new Map<string, string[]>()
  for (const [path, { version }] of Object.entries(packagesOf(lock))) {
    const name = packageNameOf(path)
    if (name === undefined || version === undefined) continue
    found.set(name, [...(found.get(name) ?? []), version])
  }
  return found
}

// A stale entry is standing permission for a package that left; three already were.
export const staleAcknowledgements = (installed: ReadonlyMap<string, string[]>): string[] =>
  ACKNOWLEDGED.filter((entry) => {
    const { name, version } = parseEntry(entry)
    return !(installed.get(name) ?? []).some((candidate) => isCovered(candidate, version))
  })
