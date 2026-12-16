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

test('the toolbar carries no key buttons; Keys is a sidebar segment (#263)', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'My key' })).toHaveCount(0)
  await expect(page.locator('.sidebar-nav [data-value="keys"]')).toHaveCount(1)
})

test('before any swap, the panel shows your key and how sharing starts', async ({ page }) => {
  await showPanel(page, 'keys')
  await expect(page.getByText('Your key', { exact: true })).toBeVisible()
  await expect(page.locator('.key-fp')).toHaveText(/^([0-9a-f]{4} ){7}[0-9a-f]{4}$/)
  const lines = await page.locator('.key-fp').evaluate((print) => {
    const height = Number.parseFloat(getComputedStyle(print).lineHeight)
    return Math.round(print.getBoundingClientRect().height / height)
  })
  expect(lines, 'two lines of four groups, never an orphan').toBe(2)
  await expect(page.getByRole('heading', { name: 'Share diffs with someone' })).toBeVisible()
})

test('trusted keys are listed in the panel', async () => {
  const dir = freshProfileDir()
  const keys = ['Ana', 'Jonas', 'QA team'].map((label) => ({
    fingerprint: randomBytes(16).toString('hex'),
    label,
    sign: 'c2lnbg==',
    box: 'Ym94'
  }))
  writeFileSync(join(dir, 'trusted-keys.json'), JSON.stringify(keys))
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await showPanel(page, 'keys')
    await expect(page.getByRole('heading', { name: 'Trusted 3' })).toBeVisible()
    await expect(page.locator('.keys-panel li.key')).toHaveCount(3)
  } finally {
    await app.close()
    rmSync(dir, { force: true, recursive: true })
  }
})

// "Trusted · 5" once ran into "+ Add", and every fingerprint broke after six groups.
test('the trusted header keeps clear of its buttons, and a fingerprint reads on one line', async () => {
  const dir = freshProfileDir()
  const keys = ['Ana Petrova', 'Ben Okafor', 'Chen Wei', 'Dana Ruiz', 'Platform team'].map(
    (label) => ({
      fingerprint: randomBytes(16).toString('hex'),
      label,
      sign: 'c2lnbg==',
      box: 'Ym94'
    })
  )
  writeFileSync(join(dir, 'trusted-keys.json'), JSON.stringify(keys))
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await showPanel(page, 'keys')
    const title = page.locator('.trusted-head h3')
    await expect(title).toBeVisible()
    expect(await title.evaluate((heading) => heading.scrollWidth - heading.clientWidth)).toBe(0)
    const lines = await page
      .locator('.keys-panel li.key .fp')
      .first()
      .evaluate((print) => {
        const size = Number.parseFloat(getComputedStyle(print).fontSize)
        return Math.round(print.getBoundingClientRect().height / (size * 1.2))
      })
    expect(lines).toBe(1)
  } finally {
    await app.close()
    rmSync(dir, { force: true, recursive: true })
  }
})
