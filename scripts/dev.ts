// `npm run dev`: the app from source, in its own profile (separateDevProfile.ts),
// seeded with `make local-seed`'s library the first time that profile is used.
import { type ExecFileSyncOptions, execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEV_PROFILE_NAME } from '../src/App/MainProcess/Boot/devProfileName.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const VITE = join(ROOT, 'node_modules', 'electron-vite', 'bin', 'electron-vite.js')

function appSupportDir(): string {
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support')
  if (process.platform === 'win32')
    return process.env['APPDATA'] ?? join(homedir(), 'AppData', 'Roaming')
  return process.env['XDG_CONFIG_HOME'] ?? join(homedir(), '.config')
}

const profile = join(appSupportDir(), DEV_PROFILE_NAME)
const seededMark = join(profile, '.dev-seeded')
const quiet: ExecFileSyncOptions = { cwd: ROOT, stdio: 'inherit' }

function seed(): void {
  if (!existsSync(join(ROOT, 'build', 'main', 'index.js'))) {
    execFileSync(process.execPath, ['--max-old-space-size=4096', VITE, 'build'], quiet)
  }
  execFileSync(
    process.execPath,
    ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', join(ROOT, 'scripts', 'seedLocal.ts')],
    { ...quiet, env: { ...process.env, SEED_USER_DATA: profile } }
  )
  mkdirSync(profile, { recursive: true })
  writeFileSync(seededMark, new Date().toISOString())
}

function seedOnce(): void {
  if (existsSync(seededMark) || process.env['DIFFBRO_DEV_NO_SEED']) return
  console.log(`Seeding the dev profile at ${profile} (once; delete it to start again)…`)
  try {
    seed()
  } catch (failure) {
    console.warn(`Seeding skipped: ${failure instanceof Error ? failure.message : String(failure)}`)
  }
}

seedOnce()
const dev = spawn(
  process.execPath,
  [VITE, 'dev', ...process.argv.slice(2), '--', `--user-data-dir=${profile}`],
  { cwd: ROOT, stdio: 'inherit' }
)
dev.on('exit', (code) => process.exit(code ?? 0))
