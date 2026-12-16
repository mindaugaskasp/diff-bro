import type { ElectronApplication, Page } from '@playwright/test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, openSide, setViewOption, test } from '../../Support/fixtures.ts'

// Main reads the file and recognises it by NAME; neither Monaco nor the structure tree shows it.

type Package = readonly [name: string, version: string, isDev?: boolean]

const lockfile = (entries: readonly Package[]): string =>
  JSON.stringify(
    {
      lockfileVersion: 3,
      name: 'demo',
      packages: {
        '': {
          name: 'demo',
          dependencies: { vue: '^3.4.0' },
          devDependencies: { vitest: '^4.0.0' }
        },
        ...Object.fromEntries(
          entries.map(([name, version, isDev]) => [
            `node_modules/${name}`,
            { version, license: 'MIT', ...(isDev === true ? { dev: true } : {}) }
          ])
        )
      }
    },
    null,
    2
  )

const BEFORE = lockfile([
  ['vue', '3.4.21'],
  ['vitest', '4.1.9', true],
  ['@vue/shared', '3.4.21'],
  ['gone', '1.0.0']
])
const AFTER = lockfile([
  ['vue', '3.5.13'],
  ['vitest', '4.1.9', true],
  ['@vue/shared', '3.5.13']
])

function lockfilePair(dir: string): [string, string] {
  const left = join(dir, 'before')
  const right = join(dir, 'after')
  mkdirSync(left)
  mkdirSync(right)
  writeFileSync(join(left, 'package-lock.json'), BEFORE)
  writeFileSync(join(right, 'package-lock.json'), AFTER)
  return [join(left, 'package-lock.json'), join(right, 'package-lock.json')]
}

async function openPair(...[app, page, dir]: [ElectronApplication, Page, string]): Promise<void> {
  const [left, right] = lockfilePair(dir)
  await openSide(app, page, 'left', left)
  await openSide(app, page, 'right', right)
}

test('two lockfiles open as dependencies, not as text', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-deps-'))
  try {
    await openPair(app, page, dir)

    // Unasked, the way a Mermaid pair opens as a picture.
    await expect(page.locator('.deps-diff')).toBeVisible({ timeout: 20000 })
    await expect(page.locator('.monaco-diff-editor')).toHaveCount(0)

    // What the reader asked for is on screen; what came with it is folded away.
    await expect(page.locator('.deps-row')).toHaveCount(1)
    const row = page.locator('.deps-row').first()
    await expect(row).toContainText('vue')
    await expect(row).toContainText('3.4.21')
    await expect(row).toContainText('3.5.13')
    await expect(row).toContainText('minor')

    const band = page.locator('.status-band')
    await expect(band).toContainText('1 removed')
    await expect(band).toContainText('2 bumped')
    await expect(band).toContainText('Asked for')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the carried packages are one press away, and the text is one toggle away', async ({
  app,
  page
}) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-deps-fold-'))
  try {
    await openPair(app, page, dir)
    await expect(page.locator('.deps-diff')).toBeVisible({ timeout: 20000 })

    await page.getByTestId('deps-transitive').click()
    // @vue/shared bumped and `gone` went: both carried, neither asked for.
    await expect(page.locator('.deps-row')).toHaveCount(3)
    await expect(page.locator('.deps-row', { hasText: 'gone' })).toBeVisible()

    // Through the helper: a narrow window folds View into the toolbar's overflow.
    await setViewOption(page, 'Dependencies', false)
    await expect(page.locator('.monaco-diff-editor')).toBeVisible({ timeout: 20000 })
    await expect(page.locator('.deps-diff')).toHaveCount(0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
