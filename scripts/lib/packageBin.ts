// Never `npx`: on Windows it is a .cmd that execFile cannot spawn. Read from disk because
// a package's `exports` map need not expose its package.json, and dependency-cruiser's does not.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from '../../src/Shared/Kernel/z.ts'

const ManifestSchema = z.object({ bin: z.union([z.string(), z.record(z.string(), z.string())]) })
const NODE_MODULES = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'node_modules')

export function packageBin(packageName: string, binName = packageName): string {
  const home = join(NODE_MODULES, packageName)
  const manifest: unknown = JSON.parse(readFileSync(join(home, 'package.json'), 'utf8'))
  const { bin } = ManifestSchema.parse(manifest)
  const entry = typeof bin === 'string' ? bin : bin[binName]
  if (entry === undefined) throw new Error(`${packageName} has no bin named ${binName}`)
  return join(home, entry)
}
