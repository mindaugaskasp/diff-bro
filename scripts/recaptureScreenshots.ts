#!/usr/bin/env node
// Runs in the container (`make screenshots`): Playwright's _electron cannot launch the macOS Electron build.
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { _electron as electron } from '@playwright/test'
import {
  type ShotSession,
  loadPair,
  newComparison,
  setTheme,
  shoot
} from './lib/screenshots/appDriver.ts'
import {
  FIXTURES,
  removeFixtures,
  writeDiagramFixtures,
  writeSpreadsheetFixtures
} from './lib/screenshots/fixtureFiles.ts'
import { seedLibrary } from './lib/screenshots/seedLibrary.ts'

const MAIN = join(fileURLToPath(new URL('..', import.meta.url)), 'build', 'main', 'index.js')

async function shootJsonDiff(session: ShotSession): Promise<void> {
  const { page } = session
  console.log('Loading JSON diff…')
  await loadPair(session, { before: FIXTURES.jsonBefore, after: FIXTURES.jsonAfter })
  await page.locator('.status-band .add').waitFor({ state: 'visible' })
  await shoot(session, 'diff-dark')
  await setTheme(page, 'Light')
  await shoot(session, 'diff-light')
  await setTheme(page, 'Dark')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('dialog', { name: 'Save diff' }).waitFor({ state: 'visible' })
  // The sheet eases in; a shot taken at once catches it half drawn.
  await page.waitForTimeout(400)
  await shoot(session, 'save-encrypted')
  // It holds unsaved input, so Escape does not close it.
  const save = page.getByRole('dialog', { name: 'Save diff' })
  await save.getByRole('button', { name: 'Cancel' }).click()
  await save.waitFor({ state: 'hidden' })
}

async function shootSpreadsheetDiff(session: ShotSession): Promise<void> {
  await newComparison(session.page)
  console.log('Loading spreadsheet diff…')
  await loadPair(session, { before: FIXTURES.sheetBefore, after: FIXTURES.sheetAfter })
  await session.page.locator('.sheet-tabs').waitFor({ state: 'visible' })
  await shoot(session, 'spreadsheet-diff')
}

async function shootDiagramDiff(session: ShotSession): Promise<void> {
  const { page } = session
  console.log('Loading diagram diff…')
  await newComparison(page)
  await writeDiagramFixtures()
  await loadPair(session, { before: FIXTURES.diagramBefore, after: FIXTURES.diagramAfter })
  await page
    .locator('.toolbar')
    .getByRole('button', { name: /^View\b/ })
    .click()
  await page.getByRole('checkbox', { name: /Diagram/i }).check()
  // Union view: one layout carrying both revisions is the thing worth showing.
  await page.getByRole('checkbox', { name: 'Split view' }).uncheck()
  await page.keyboard.press('Escape')
  await page.locator('.dg-stage svg').first().waitFor({ state: 'visible' })
  await page.waitForTimeout(1200)
  await shoot(session, 'diagram-diff')
}

async function shootAll(session: ShotSession): Promise<void> {
  await session.page.waitForLoadState('domcontentloaded')
  console.log('Seeding demo library…')
  await seedLibrary(session.page)
  await shoot(session, 'empty-state')
  await shootJsonDiff(session)
  await shootSpreadsheetDiff(session)
  await shootDiagramDiff(session)
}

async function main(): Promise<void> {
  if (!existsSync(MAIN)) {
    console.error(`Build missing (${MAIN}). Run 'npm run build' first.`)
    process.exit(1)
  }
  const wanted = new Set(process.argv.slice(2))
  await writeSpreadsheetFixtures()
  const profileDir = mkdtempSync(join(tmpdir(), 'diffbro-shots-profile-'))
  const app = await electron.launch({ args: [MAIN, `--user-data-dir=${profileDir}`] })
  try {
    await shootAll({ app, page: await app.firstWindow(), wanted })
  } finally {
    await app.close()
    removeFixtures()
    rmSync(profileDir, { recursive: true, force: true })
    console.log('Cleaned up fixtures and temp profile.')
  }
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
