// Generate the Homebrew cask for Diff Bro's macOS build.
//
//   node scripts/genHomebrewCask.ts [version] [--dmg <path>]
//
// version    defaults to package.json's version.
// --dmg      hash a local DMG (e.g. dist/diff-bro-v0.1.8.dmg after a build);
//            otherwise the script downloads the tagged release asset and hashes
//            that, so the sha256 matches exactly what users will download.
//
// The result is written to packaging/homebrew/diff-bro.rb; see docs/packaging.md.
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from '../src/Shared/Kernel/z.ts'
import { REPO, asset, caskText } from './lib/homebrewCask.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ManifestSchema = z.object({ version: z.string() })

async function versionOf(args: readonly string[], localDmg: string | undefined): Promise<string> {
  const named = args.find((arg) => !arg.startsWith('--') && arg !== localDmg)
  if (named !== undefined) return named
  const manifest: unknown = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  return ManifestSchema.parse(manifest).version
}

async function fetchReleaseBytes(url: string, version: string): Promise<Buffer> {
  process.stderr.write(`Downloading ${url} to compute sha256…\n`)
  const response = await fetch(url)
  if (!response.ok)
    throw new Error(
      `Could not fetch ${url} (HTTP ${String(response.status)}). Is v${version} released?`
    )
  return Buffer.from(await response.arrayBuffer())
}

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const dmgFlag = args.indexOf('--dmg')
  const localDmg = dmgFlag === -1 ? undefined : args[dmgFlag + 1]
  const version = await versionOf(args, localDmg)
  const url = `https://github.com/${REPO}/releases/download/v${version}/${asset(version)}`
  const bytes =
    localDmg === undefined ? await fetchReleaseBytes(url, version) : await readFile(localDmg)
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const out = join(root, 'packaging', 'homebrew', 'diff-bro.rb')
  await writeFile(out, caskText({ version, sha256 }))
  process.stderr.write(`Wrote ${out}\n  version ${version}\n  sha256  ${sha256}\n`)
}

main().catch((failure: unknown) => {
  process.stderr.write(`${failure instanceof Error ? failure.message : String(failure)}\n`)
  process.exit(1)
})
