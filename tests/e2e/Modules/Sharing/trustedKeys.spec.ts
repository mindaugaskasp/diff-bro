import { randomBytes } from 'node:crypto'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'

// The single-key round-trip is in roundtrip.spec; this stresses the manager with an org's worth of keys.
const KEY_COUNT = 15

// Listing, rename and remove do not re-validate key material; only import does.
function seedTrustedKeys(dir: string): void {
  const keys = Array.from({ length: KEY_COUNT }, (_slot, i) => ({
    fingerprint: randomBytes(16).toString('hex'),
    label: `Teammate ${String(i + 1).padStart(2, '0')}`,
    sign: 'c2lnbg==',
    box: 'Ym94'
  }))
  writeFileSync(join(dir, 'trusted-keys.json'), JSON.stringify(keys))
}

// DialogShell stops Escape on window in capture, so the row's own cancel handler never ran.
test('Escape cancels an in-progress edit and leaves the list in place', async () => {
  test.setTimeout(60_000)
  const dir = freshProfileDir()
  seedTrustedKeys(dir)
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)

  try {
    await showPanel(page, 'keys')
    const keysPanel = page.locator('.keys-panel')
    await expect(keysPanel).toBeVisible()

    const row = keysPanel.locator('li.key').first()
    await row.locator('.label').click()
    const editor = keysPanel.locator('input.inline-edit')
    await expect(editor).toBeVisible()
    await editor.fill('Half-typed name')

    await page.keyboard.press('Escape')
    await expect(editor).toHaveCount(0)
    await expect(keysPanel).toBeVisible()
    await expect(row).toContainText('Teammate 01')
    await expect(keysPanel).not.toContainText('Half-typed name')

    // The panel is part of the sidebar: with nothing being edited, Escape closes nothing.
    await page.keyboard.press('Escape')
    await expect(keysPanel).toBeVisible()
  } finally {
    await app.close()
    rmSync(dir, { force: true, recursive: true })
  }
})

// The first edit is cancelled first: autofocus fires once per page, so a reopened field could not blur.
for (const [field, opener] of [
  ['name', '.label'],
  ['email', '.mail']
] as const) {
  test(`a click outside closes the ${field} being edited`, async () => {
    test.setTimeout(60_000)
    const dir = freshProfileDir()
    seedTrustedKeys(dir)
    const app = await launchApp(dir)
    const page = await firstReadyPage(app)

    try {
      await showPanel(page, 'keys')
      const keysPanel = page.locator('.keys-panel')
      const row = keysPanel.locator('li.key').first()
      const editor = keysPanel.locator('input.inline-edit')
      await row.locator('.label').click()
      await page.keyboard.press('Escape')
      await expect(editor).toHaveCount(0)

      await row.locator(opener).click()
      await expect(editor).toBeFocused()

      const panel = await boxOf(keysPanel)
      await page.mouse.click(panel.x + panel.width / 2, panel.y + panel.height - 4)
      await expect(editor).toHaveCount(0)
    } finally {
      await app.close()
      rmSync(dir, { force: true, recursive: true })
    }
  })
}

test('the trusted-keys manager stays stable with 15 keys', async () => {
  test.setTimeout(60_000)
  const dir = freshProfileDir()
  seedTrustedKeys(dir)
  let app = await launchApp(dir)
  let page = await firstReadyPage(app)

  try {
    await showPanel(page, 'keys')
    const keysPanel = page.locator('.keys-panel')
    await expect(keysPanel).toBeVisible()

    // The list bounds itself with a scroll rather than overflowing the window.
    await expect(keysPanel.locator('li.key')).toHaveCount(KEY_COUNT)
    await expect(keysPanel.getByText('Teammate 01', { exact: true })).toBeVisible()
    await expect(keysPanel.getByText('Teammate 15', { exact: true })).toBeVisible()
    const isScrolling = await keysPanel
      .locator('.keys')
      .evaluate((keys) => keys.scrollHeight > keys.clientHeight + 1)
    expect(isScrolling).toBe(true)

    const target = keysPanel.locator('li.key', { hasText: 'Teammate 08' })
    await target.getByRole('button', { name: 'Rename' }).click()
    await keysPanel.locator('input.inline-edit').fill('Teammate 08 — laptop')
    await keysPanel.locator('input.inline-edit').press('Enter')
    await expect(keysPanel.getByText('Teammate 08 — laptop')).toBeVisible()
    await expect(keysPanel.locator('li.key')).toHaveCount(KEY_COUNT)

    const confirmRemove = (): Promise<void> =>
      page
        .getByRole('dialog', { name: 'Remove trusted key?' })
        .getByRole('button', { name: 'Remove' })
        .click()
    await keysPanel
      .locator('li.key', { hasText: 'Teammate 03' })
      .getByRole('button', { name: 'Remove' })
      .click()
    await confirmRemove()
    await expect(keysPanel.locator('li.key')).toHaveCount(KEY_COUNT - 1)
    await keysPanel
      .locator('li.key', { hasText: 'Teammate 12' })
      .getByRole('button', { name: 'Remove' })
      .click()
    await confirmRemove()
    await expect(keysPanel.locator('li.key')).toHaveCount(KEY_COUNT - 2)
    await expect(keysPanel.getByText('Teammate 03', { exact: true })).toBeHidden()
    await expect(keysPanel.getByText('Teammate 12', { exact: true })).toBeHidden()
    await expect(keysPanel.getByText('Teammate 01', { exact: true })).toBeVisible()
    await expect(keysPanel.getByText('Teammate 08 — laptop')).toBeVisible()

    await app.close()
    app = await launchApp(dir)
    page = await firstReadyPage(app)
    await showPanel(page, 'keys')
    const relaunchedPanel = page.locator('.keys-panel')
    await expect(relaunchedPanel.locator('li.key')).toHaveCount(KEY_COUNT - 2)
    await expect(relaunchedPanel.getByText('Teammate 08 — laptop')).toBeVisible()
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
