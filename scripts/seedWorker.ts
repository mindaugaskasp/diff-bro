// The half of `make local-seed` that holds the real vault key. Spawned as plain Electron, never
// under Playwright: macOS denies a debugger-attached process the keychain item, and the seed
// would then write a vault the app can never read. Every module it loads runs without a bundler.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { app, safeStorage } from 'electron'
import { z } from '../src/Shared/Kernel/z.ts'
import { recordedFolder } from '../src/Modules/Vault/Infrastructure/recordedFolder.ts'
import { sealText } from '../src/Modules/Vault/Infrastructure/sealText.ts'
import { openText } from '../src/Modules/Vault/Infrastructure/openText.ts'
import { newIdentityKeys } from '../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys.ts'
import { fingerprintOf } from '../src/Modules/Sharing/Infrastructure/PublicKey/fingerprintOf.ts'
import { sealEntry } from '../src/Modules/Sharing/Infrastructure/Sealing/sealEntry.ts'
import { shareFilename } from '../src/Modules/Sharing/Infrastructure/Sealing/shareFilename.ts'
import { storeAt } from './lib/seed/libraryStores.ts'
import { type SeedContext, runClean, runSeed } from './lib/seed/seedRun.ts'
import { type SeedReport, SeedPayloadSchema } from './lib/seed/workerContract.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const [payloadPath = '', reportPath = ''] = process.argv.slice(-2)
const PackageSchema = z.object({ name: z.string() })

// Names both userData and the keychain item, so it must match what `npm run dev` runs as.
app.setName(PackageSchema.parse(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))).name)

function finish(report: SeedReport): void {
  writeFileSync(reportPath, JSON.stringify(report))
  app.exit(report.error === undefined ? 0 : 1)
}

function seedContext(): SeedContext {
  const profile = app.getPath('userData')
  const folder = recordedFolder(profile) ?? profile
  mkdirSync(folder, { recursive: true })
  const profileFile = (name: string): string => join(folder, name)
  return {
    profileFile,
    keychain: safeStorage,
    sealing: { newIdentityKeys, fingerprintOf, sealEntry, shareFilename },
    crypt: { sealText, openText },
    stores: {
      snippetStore: storeAt(profileFile, 'snippets'),
      vaultStore: storeAt(profileFile, 'vault')
    }
  }
}

function run(): SeedReport {
  const payload = SeedPayloadSchema.parse(JSON.parse(readFileSync(payloadPath, 'utf-8')))
  const context = seedContext()
  return payload.clean ? runClean(context, payload) : runSeed(context, payload)
}

app
  .whenReady()
  .then(run)
  .then(finish)
  .catch((error: unknown) => {
    finish({ error: error instanceof Error ? error.message : String(error) })
  })
