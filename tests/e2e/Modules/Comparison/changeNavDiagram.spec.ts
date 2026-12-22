import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { changePlace, countedChanges, expectInside } from '../../Support/changeSteps.ts'
import { clickAppMenuItem, expect, openSide, setViewOption, test } from '../../Support/fixtures.ts'

const BEFORE = `flowchart TD
  Ingest[Ingest] --> Validate{Valid?}
  Validate --> Transform[Transform]
  Validate --> Reject[Reject]
  Transform --> Publish[Publish]`

const AFTER = `flowchart TD
  Ingest[Ingest] --> Validate{Valid?}
  Validate --> Transform[Transform]
  Validate --> Quarantine[Quarantine]
  Transform --> Publish[Publish]`

// One node gone with its edge, one node come with its edge.
const CHANGES = 4

async function openDiagram(
  ...[app, page, dir, after]: [ElectronApplication, Page, string, string]
): Promise<void> {
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'before.mmd'), BEFORE)
  writeFileSync(join(dir, 'after.mmd'), after)
  await openSide(app, page, 'left', join(dir, 'before.mmd'))
  await openSide(app, page, 'right', join(dir, 'after.mmd'))
  await setViewOption(page, /^Diagram$/i)
  await setViewOption(page, 'Split view', false)
  await expect(page.locator('.dg-stage svg')).toHaveCount(1, { timeout: 20000 })
}

const ring = (page: Page): Locator => page.locator('.dg-stage .dg-current')
const ringId = async (page: Page): Promise<string> =>
  (await ring(page).getAttribute('data-id')) ?? (await ring(page).getAttribute('id')) ?? ''

test('the diagram counts its changes in the band and steps through them, ringing each in sight', async ({
  app,
  page,
  profileDir
}) => {
  await openDiagram(app, page, join(profileDir, 'pair'), AFTER)
  await expect(changePlace(page)).toHaveText(`Change 1 of ${String(CHANGES)}`)
  expect(await countedChanges(page)).toBe(CHANGES)
  await expect(ring(page)).toHaveCount(1)

  const visited = [await ringId(page)]
  for (let step = 2; step <= CHANGES; step += 1) {
    await clickAppMenuItem(app, 'Next Change')
    await expect(changePlace(page)).toHaveText(`Change ${String(step)} of ${String(CHANGES)}`)
    await expect(ring(page)).toHaveCount(1)
    await expectInside(ring(page), page.locator('.dg-stage'))
    visited.push(await ringId(page))
  }
  expect(new Set(visited).size).toBe(CHANGES)
  expect(visited.filter((id) => /flowchart-(Reject|Quarantine)-\d+$/.test(id))).toHaveLength(2)

  await clickAppMenuItem(app, 'Next Change')
  await expect(changePlace(page)).toHaveText(`Change 1 of ${String(CHANGES)}`)
  expect(await ringId(page)).toBe(visited[0])
  await clickAppMenuItem(app, 'Previous Change')
  await expect(changePlace(page)).toHaveText(`Change ${String(CHANGES)} of ${String(CHANGES)}`)
  expect(await ringId(page)).toBe(visited[CHANGES - 1])
})

test('a change dragged off the stage is brought back under it by a step', async ({
  app,
  page,
  profileDir
}) => {
  await openDiagram(app, page, join(profileDir, 'pair'), AFTER)
  await expect(ring(page)).toHaveCount(1)
  const stage = page.locator('.dg-stage')
  const box = await stage.boundingBox()
  if (box === null) throw new Error('the diagram stage is not on screen')
  await page.mouse.move(box.x + 20, box.y + 20)
  await page.mouse.down()
  await page.mouse.move(box.x + 20 + box.width * 2, box.y + 20, { steps: 4 })
  await page.mouse.up()

  await page.locator('.dgv .status-band').getByRole('button', { name: 'Next change (F7)' }).click()
  await expect(changePlace(page)).toHaveText(`Change 2 of ${String(CHANGES)}`)
  await expectInside(ring(page), stage)
})

test('two diagrams that match show no arrows', async ({ app, page, profileDir }) => {
  await openDiagram(app, page, join(profileDir, 'pair'), BEFORE)
  await expect(page.locator('.dgv .status-band')).toBeVisible()
  await expect(page.locator('.change-steps')).toHaveCount(0)
})
