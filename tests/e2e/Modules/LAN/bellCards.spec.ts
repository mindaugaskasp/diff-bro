import type { Page } from '@playwright/test'
import { type Box, boxOf } from '../../Support/boxOf.ts'
import { inStores } from '../../Support/dialogOpeners.ts'
import { expect, test } from '../../Support/fixtures.ts'
import { afterTwoFrames } from '../../Support/frames.ts'

const offerOf = (id: string, from: string): Record<string, unknown> => ({
  id,
  kind: 'diff',
  name: `${id} pricing config`,
  from,
  fromFp: id,
  receivedAt: Date.now() - 4 * 60e3,
  expiresAt: Date.now() + 864e5,
  size: 1200
})

async function openBellWithTwoOffers(page: Page): Promise<void> {
  const offers = [offerOf('o1', 'Ana Petrova'), offerOf('o2', 'Chen Wei')]
  // The store's first read of main's (empty) list may land after the offers are put in.
  await expect(async () => {
    await inStores(page, `const l = st('lan'); l.offers = a; l.offerQueue = []`, offers)
    await expect(page.getByTestId('lan-bell')).toBeVisible({ timeout: 500 })
  }).toPass({ timeout: 8000 })
  await page.getByTestId('lan-bell').click()
  await expect(page.getByTestId('lan-card')).toHaveCount(2)
}

async function cardBoxes(page: Page): Promise<Box[]> {
  await afterTwoFrames(page)
  const cards = page.getByTestId('lan-card')
  return [await boxOf(cards.nth(0)), await boxOf(cards.nth(1))]
}

test('a notification card shows its actions at rest and is one height under the pointer', async ({
  page
}) => {
  await openBellWithTwoOffers(page)
  const first = page.getByTestId('lan-card').first()
  await page.mouse.move(400, 600)
  await expect(first.getByRole('button', { name: 'Decline' })).toBeVisible()
  await expect(first.getByRole('button', { name: 'Open' })).toBeVisible()
  const resting = await cardBoxes(page)

  await first.hover()
  expect(await cardBoxes(page)).toEqual(resting)

  await page.mouse.move(400, 600)
  await first.getByRole('button', { name: 'Open' }).focus()
  expect(await cardBoxes(page)).toEqual(resting)
})
