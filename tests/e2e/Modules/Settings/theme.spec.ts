import { rmSync } from 'node:fs'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openSettings,
  saveSettings,
  test
} from '../../Support/fixtures.ts'

interface Surfaces {
  readonly ground: string
  readonly editor: string | null
  readonly band: string | null
}

// The theme is written through main's store, so a relaunch drives the whole IPC round-trip.
test('a chosen theme applies at once and persists across a relaunch', async () => {
  const profileDir = freshProfileDir()
  try {
    let app = await launchApp(profileDir)
    let page = await firstReadyPage(app)

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

    await openSettings(page)
    await page.getByRole('button', { name: 'Use the Neon theme' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'neon')
    await saveSettings(page)
    await app.close()

    app = await launchApp(profileDir)
    page = await firstReadyPage(app)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'neon')
    await app.close()
  } finally {
    rmSync(profileDir, { recursive: true, force: true })
  }
})

// With no Monaco theme defined, every dark theme drew Monaco's stock #1e1e1e and its stock bands.
test('the diff editor is painted by the theme, not by Monaco stock', async ({ page }) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('one\ntwo\nthree')
  await page.getByPlaceholder('Paste or type the changed text').fill('one\nTWO!\nthree')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()

  const surfaces = (): Promise<Surfaces> =>
    page.evaluate(() => {
      const probe = document.createElement('span')
      probe.style.display = 'none'
      document.body.append(probe)
      probe.style.color = 'var(--bg)'
      const ground = getComputedStyle(probe).color
      probe.remove()
      const editor = document.querySelector('.monaco-diff-editor .monaco-editor-background')
      // The band too: a build once dropped every --diff-* token under a themed ground.
      const band = document.querySelector(
        '.monaco-diff-editor .line-insert, .monaco-diff-editor .char-insert'
      )
      return {
        ground,
        editor: editor === null ? null : getComputedStyle(editor).backgroundColor,
        band: band === null ? null : getComputedStyle(band).backgroundColor
      }
    })

  await openSettings(page)
  await page.getByRole('button', { name: 'Use the Matrix theme' }).click()
  await saveSettings(page)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'matrix')
  let matrix = await surfaces()
  await expect(async () => {
    matrix = await surfaces()
    expect(matrix.editor, 'the editor ground must be the theme’s own').toBe(matrix.ground)
    expect(matrix.editor, 'not Monaco stock dark').not.toBe('rgb(30, 30, 30)')
  }).toPass()

  await openSettings(page)
  await page.getByRole('button', { name: 'Use the Nyan theme' }).click()
  await saveSettings(page)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'nyan')
  let nyan = await surfaces()
  await expect(async () => {
    nyan = await surfaces()
    expect(nyan.editor).toBe(nyan.ground)
    expect(nyan.editor, 'two themes must not paint the same editor').not.toBe(matrix.editor)
  }).toPass()

  // Monaco's stock inserted band is a green at 20% alpha; a themed one is opaque.
  for (const [name, surface] of [
    ['matrix', matrix],
    ['nyan', nyan]
  ] as const) {
    expect(surface.band, `${name} must paint a diff band`).toBeTruthy()
    expect(surface.band, `${name} band must not be Monaco stock`).not.toMatch(/155,\s*185,\s*85/)
  }
  expect(nyan.band, 'two themes must not paint the same band').not.toBe(matrix.band)
})
