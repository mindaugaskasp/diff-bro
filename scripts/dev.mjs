#!/usr/bin/env node
// `npm run dev`: the app from source, in its own profile (separateDevProfile.ts),
// seeded with `make local-seed`'s library the first time that profile is used.

import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEV_PROFILE_NAME } from '../src/App/MainProcess/Boot/devProfileName.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const VITE = join(ROOT, 'node_modules', 'electron-vite', 'bin', 'electron-vite.js')

function appData() {
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support')
  if (process.platform === 'win32')
    return process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming')
  return process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config')
}

const profile = join(appData(), DEV_PROFILE_NAME)
const seededMark = join(profile, '.dev-seeded')
const quiet = { cwd: ROOT, stdio: 'inherit' }

function seedOnce() {
  if (existsSync(seededMark) || process.env.DIFFBRO_DEV_NO_SEED) return
  console.log(`Seeding the dev profile at ${profile} (once; delete it to start again)…`)
  try {
    if (!existsSync(join(ROOT, 'build', 'main', 'index.js'))) {
      execFileSync(process.execPath, ['--max-old-space-size=4096', VITE, 'build'], quiet)
    }
    execFileSync(
      process.execPath,
      ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', join(ROOT, 'scripts', 'seed-local.mjs')],
      { ...quiet, env: { ...process.env, SEED_USER_DATA: profile } }
    )
    mkdirSync(profile, { recursive: true })
    writeFileSync(seededMark, new Date().toISOString())
  } catch (error) {
    console.warn(`Seeding skipped: ${error.message}`)
  }
}

seedOnce()
const dev = spawn(
  process.execPath,
  [VITE, 'dev', ...process.argv.slice(2), '--', `--user-data-dir=${profile}`],
  quiet
)
dev.on('exit', (code) => process.exit(code ?? 0))
