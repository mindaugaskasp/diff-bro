import type { ElectronApplication, Page } from '@playwright/test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { clickAppMenuItem, expect, openSide, paneLabel, test } from '../../Support/fixtures.ts'

// navigator.clipboard is denied here, so the side is read back through main.

const LEFT_TEXT = 'one\ntwo\nthree\n'
const RIGHT_TEXT = 'one\nTWO\nthree\n'

interface TwoFiles {
  readonly dir: string
  readonly left: string
  readonly right: string
}

function twoFiles(): TwoFiles {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-copyside-'))
  const left = join(dir, 'alpha.txt')
  const right = join(dir, 'beta.txt')
  writeFileSync(left, LEFT_TEXT)
  writeFileSync(right, RIGHT_TEXT)
  return { dir, left, right }
}

async function loadPair(
  ...[app, page, left, right]: [ElectronApplication, Page, string, string]
): Promise<void> {
  await openSide(app, page, 'left', left)
  await openSide(app, page, 'right', right)
  await expect(paneLabel(page, 'right')).toHaveText('beta.txt')
}

const readClipboard = (app: ElectronApplication): Promise<string> =>
  app.evaluate(({ clipboard }) => clipboard.readText())
const clearClipboard = (app: ElectronApplication): Promise<void> =>
  app.evaluate(({ clipboard }) => {
    clipboard.clear()
  })

// Through the menu item: a CDP-injected key never reaches a native accelerator.
test('the Edit menu copies each side verbatim, not the diff between them', async ({
  app,
  page
}) => {
  const { dir, left, right } = twoFiles()
  try {
    await loadPair(app, page, left, right)

    await clearClipboard(app)
    await clickAppMenuItem(app, 'Left Side')
    await expect.poll(() => readClipboard(app)).toBe(LEFT_TEXT)

    await clearClipboard(app)
    await clickAppMenuItem(app, 'Right Side')
    await expect.poll(() => readClipboard(app)).toBe(RIGHT_TEXT)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
