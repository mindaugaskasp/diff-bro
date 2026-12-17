import type { Locator, Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  test,
  withoutLan
} from '../../Support/fixtures.ts'
import {
  type LibraryIds,
  inStores,
  seedLibrary,
  seedTrustedKeys
} from '../../Support/dialogOpeners.ts'

// Five trusted keys, one of them without an address, and a saved diff to share.
async function withShareDialog(use: (share: Locator, page: Page) => Promise<void>): Promise<void> {
  const dir = withoutLan(freshProfileDir())
  seedTrustedKeys(dir)
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    const ids: LibraryIds = await seedLibrary(page)
    await inStores(page, `st('share').shareEntry(a)`, ids.id)
    const share = page.getByRole('dialog', { name: 'Share diff' })
    await expect(share.locator('.recipients li')).toHaveCount(5)
    await use(share, page)
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
}

interface Edges {
  readonly top: number
  readonly bottom: number
}

async function edgesOf(target: Locator): Promise<Edges> {
  const box = await target.boundingBox()
  if (box === null) throw new Error('nothing is drawn there')
  return { top: box.y, bottom: box.y + box.height }
}

test('the share dialog speaks of people and email', async () => {
  await withShareDialog(async (share) => {
    await expect(share.locator('.field-label')).toHaveText('Share with')
    const search = share.getByRole('searchbox', { name: 'Search people' })
    await expect(search).toHaveAttribute('placeholder', 'Search people…')
    await expect(search).toBeFocused()
    await expect(share.locator('.listfoot span').first()).toHaveText('5 people')
    await expect(share.getByRole('button', { name: 'Add person…' })).toBeVisible()
    await expect(share.locator('.rc-mail.none')).toHaveText(['No email'])
    await expect(share).not.toContainText(/Seal for|recipient|no address|\d keys?\b/i)

    const hasEmail = share.getByRole('button', { name: 'Has email', exact: true })
    await expect(hasEmail).toHaveAttribute('data-tip', 'Show only people with an email address')
    await hasEmail.click()
    await expect(share.locator('.recipients li')).toHaveCount(4)
    await expect(share.locator('.listfoot span').first()).toHaveText('4 of 5')
  })
})

test('the list sits directly under the search row until someone is picked', async () => {
  await withShareDialog(async (share) => {
    const filterbar = share.locator('.filterbar')
    const rows = share.locator('.rows')
    const strip = share.locator('ul.picked')
    const between = await share
      .locator('.picker')
      .evaluate((picker) => Number.parseFloat(getComputedStyle(picker).rowGap))

    await expect(strip).toHaveCount(0)
    const unpicked = (await edgesOf(rows)).top - (await edgesOf(filterbar)).bottom
    expect(Math.abs(unpicked - between)).toBeLessThanOrEqual(0.5)

    await share.getByRole('checkbox').first().check()
    await expect(strip.locator('.chip')).toHaveCount(1)
    const stripEdges = await edgesOf(strip)
    expect(stripEdges.top).toBeGreaterThanOrEqual((await edgesOf(filterbar)).bottom)
    expect((await edgesOf(rows)).top).toBeGreaterThanOrEqual(stripEdges.bottom)

    await strip.locator('.chip').click()
    await expect(strip).toHaveCount(0)
    const again = (await edgesOf(rows)).top - (await edgesOf(filterbar)).bottom
    expect(Math.abs(again - between)).toBeLessThanOrEqual(0.5)
  })
})
