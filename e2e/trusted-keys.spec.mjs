import { rmSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import {
  test,
  expect,
  launchApp,
  freshUserDataDir,
  firstReadyPage,
  showPanel
} from './fixtures.mjs'

// The single-key trust round-trip is covered in sharing.spec. This one stresses
// the *manager* UI: does it stay stable and usable with a realistic org's worth
// of trusted keys (10–15)? The list is meant to bound itself (max-height +
// scroll) rather than push the dialog off-screen, and rename/remove must operate
// on the right row without disturbing the others.
const N = 15

// Seed the trusted-keys store directly (listing/rename/remove don't re-validate
// key material — only import does, and that's tested elsewhere). Each entry needs
// a unique fingerprint + a label; sign/box are unused by the manager.
function seedTrustedKeys(dir) {
  const keys = Array.from({ length: N }, (_, i) => ({
    fingerprint: randomBytes(16).toString('hex'),
    label: `Teammate ${String(i + 1).padStart(2, '0')}`,
    sign: 'c2lnbg==',
    box: 'Ym94'
  }))
  writeFileSync(join(dir, 'trusted-keys.json'), JSON.stringify(keys))
}

// DialogShell stops Escape on window in capture, so the row's own cancel handler
// never ran: Escape closed the whole manager and discarded what was being typed.
test('Escape cancels an in-progress edit and leaves the list in place', async () => {
  test.setTimeout(60_000)
  const dir = freshUserDataDir()
  seedTrustedKeys(dir)
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)

  try {
    await showPanel(page, 'keys')
    const mgr = page.locator('.keys-panel')
    await expect(mgr).toBeVisible()

    const row = mgr.locator('li.key').first()
    await row.locator('.label').click()
    const editor = mgr.locator('input.inline-edit')
    await expect(editor).toBeVisible()
    await editor.fill('Half-typed name')

    await page.keyboard.press('Escape')
    // The edit is dropped, the manager stays, and the original name survives.
    await expect(editor).toHaveCount(0)
    await expect(mgr).toBeVisible()
    await expect(row).toContainText('Teammate 01')
    await expect(mgr).not.toContainText('Half-typed name')

    // The panel is part of the sidebar: with nothing being edited there is
    // nothing for Escape to close.
    await page.keyboard.press('Escape')
    await expect(mgr).toBeVisible()
  } finally {
    await app.close()
    rmSync(dir, { force: true, recursive: true })
  }
})

// Opening a field and clicking away, with nothing typed, must close it. The
// first edit is cancelled first: autofocus only ever fires once in a page, so
// a field opened a second time started without focus and could not blur.
for (const [field, opener] of [
  ['name', '.label'],
  ['email', '.mail']
]) {
  test(`a click outside closes the ${field} being edited`, async () => {
    test.setTimeout(60_000)
    const dir = freshUserDataDir()
    seedTrustedKeys(dir)
    const app = await launchApp(dir)
    const page = await firstReadyPage(app)

    try {
      await showPanel(page, 'keys')
      const mgr = page.locator('.keys-panel')
      const row = mgr.locator('li.key').first()
      const editor = mgr.locator('input.inline-edit')
      await row.locator('.label').click()
      await page.keyboard.press('Escape')
      await expect(editor).toHaveCount(0)

      await row.locator(opener).click()
      await expect(editor).toBeFocused()

      const panel = await mgr.boundingBox()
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
  const dir = freshUserDataDir()
  seedTrustedKeys(dir)
  let app = await launchApp(dir)
  let page = await firstReadyPage(app)

  try {
    await showPanel(page, 'keys')
    const mgr = page.locator('.keys-panel')
    await expect(mgr).toBeVisible()

    // Every key renders, and the list bounds itself with a scroll rather than
    // overflowing the dialog/window.
    await expect(mgr.locator('li.key')).toHaveCount(N)
    await expect(mgr.getByText('Teammate 01', { exact: true })).toBeVisible()
    await expect(mgr.getByText('Teammate 15', { exact: true })).toBeVisible()
    const scrolls = await mgr
      .locator('.keys')
      .evaluate((el) => el.scrollHeight > el.clientHeight + 1)
    expect(scrolls).toBe(true)

    // Rename a mid-list key: only that row changes, the count holds.
    const target = mgr.locator('li.key', { hasText: 'Teammate 08' })
    await target.getByRole('button', { name: 'Rename' }).click()
    await mgr.locator('input.inline-edit').fill('Teammate 08 — laptop')
    await mgr.locator('input.inline-edit').press('Enter')
    await expect(mgr.getByText('Teammate 08 — laptop')).toBeVisible()
    await expect(mgr.locator('li.key')).toHaveCount(N)

    // Remove two different rows (each behind a confirmation): the count drops,
    // the removed ones vanish, the rest are untouched.
    const confirmRemove = () =>
      page
        .getByRole('dialog', { name: 'Remove trusted key?' })
        .getByRole('button', { name: 'Remove' })
        .click()
    await mgr
      .locator('li.key', { hasText: 'Teammate 03' })
      .getByRole('button', { name: 'Remove' })
      .click()
    await confirmRemove()
    await expect(mgr.locator('li.key')).toHaveCount(N - 1)
    await mgr
      .locator('li.key', { hasText: 'Teammate 12' })
      .getByRole('button', { name: 'Remove' })
      .click()
    await confirmRemove()
    await expect(mgr.locator('li.key')).toHaveCount(N - 2)
    await expect(mgr.getByText('Teammate 03', { exact: true })).toBeHidden()
    await expect(mgr.getByText('Teammate 12', { exact: true })).toBeHidden()
    await expect(mgr.getByText('Teammate 01', { exact: true })).toBeVisible()
    await expect(mgr.getByText('Teammate 08 — laptop')).toBeVisible()

    // The changes persist across a relaunch (the store was rewritten cleanly).
    await app.close()
    app = await launchApp(dir)
    page = await firstReadyPage(app)
    await showPanel(page, 'keys')
    const mgr2 = page.locator('.keys-panel')
    await expect(mgr2.locator('li.key')).toHaveCount(N - 2)
    await expect(mgr2.getByText('Teammate 08 — laptop')).toBeVisible()
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
