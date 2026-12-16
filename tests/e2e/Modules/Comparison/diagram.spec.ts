import type { ElectronApplication, Page } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  closeViewMenu,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openViewMenu,
  paneLabel,
  setViewOption,
  skipUnlessWindowsMayShow,
  test
} from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'
import { ELECTRON_BINARY, MAIN_ENTRY } from '../../Support/secondLaunch.ts'

skipUnlessWindowsMayShow('a second instance raises the main window')

// The layout comes from dagre inside the real bundle; jsdom has none of it.

const BEFORE = `flowchart TD
  Ingest[Ingest] --> Validate{Valid?}
  Validate -- yes --> Transform[Transform]
  Validate -- no --> Reject[Reject]
  Transform --> Publish[Publish]`

const AFTER = `flowchart TD
  Ingest[Ingest] --> Validate{Valid?}
  Validate -- yes --> Enrich[Enrich]
  Enrich --> Transform[Transform]
  Validate -- no --> Quarantine[Quarantine]
  Transform --> Publish[Publish]`

const DIAGRAM = /^Diagram$/i

interface Session {
  readonly profileDir: string
  readonly app: ElectronApplication
  readonly page: Page
  readonly work: string
}

// Through the real CLI: main vouches for a path with allowCliPath before
// file:read serves it, so a forged cli:command loads nothing.
function openPair(profileDir: string): Promise<string> {
  const work = mkdtempSync(join(tmpdir(), 'diffbro-mmd-'))
  const before = join(work, 'pipeline-v1.mmd')
  const after = join(work, 'pipeline-v2.mmd')
  writeFileSync(before, BEFORE)
  writeFileSync(after, AFTER)
  const env = { ...process.env }
  Reflect.deleteProperty(env, 'ELECTRON_RUN_AS_NODE')
  return new Promise((resolve) => {
    const launched = spawn(
      ELECTRON_BINARY,
      [MAIN_ENTRY, `--user-data-dir=${profileDir}`, 'compare', before, after],
      { env, stdio: 'ignore' }
    )
    launched.on('exit', () => {
      resolve(work)
    })
    setTimeout(() => {
      resolve(work)
    }, 8000)
  })
}

async function openSession(): Promise<Session> {
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  const work = await openPair(profileDir)
  return { profileDir, app, page, work }
}

async function closeSession(session: Session): Promise<void> {
  await session.app.close()
  rmSync(session.work, { recursive: true, force: true })
  rmSync(session.profileDir, { recursive: true, force: true })
}

test('two Mermaid files offer a Diagram view that renders one stitched picture', async () => {
  const session = await openSession()
  const { page } = session
  try {
    await expect(paneLabel(page, 'right')).toContainText('pipeline-v2.mmd', {
      timeout: 15000
    })
    // The toggle renames itself rather than adding a second control.
    const panel = await openViewMenu(page)
    const toggle = panel.getByRole('checkbox', { name: DIAGRAM })
    await expect(toggle).toBeVisible({ timeout: 15000 })
    await toggle.check()

    // Split view stays offered: it is the only way back to the stitched layout.
    await expect(panel.getByRole('checkbox', { name: 'Split view' })).toBeVisible()
    await closeViewMenu(page)
    await expect(page.locator('.dg-stage svg')).toHaveCount(2, { timeout: 20000 })
    await expect(page.locator('.dg-pane .dg-ttl').first()).toContainText('before')
    await expect(page.locator('.status-band .dg-drift')).toBeVisible()

    // One layout carrying both revisions stops an unchanged node drifting between renders.
    await setViewOption(page, 'Split view', false)
    await expect(page.locator('.dg-stage svg')).toHaveCount(1, { timeout: 20000 })
    await expect(page.locator('.dg-drift')).toHaveCount(0)
    const status = page.locator('.status-band')
    await expect(status).toContainText('Nodes')
    await expect(status).toContainText('added')
    await expect(page.locator('.dg-register')).toHaveCount(0)
    await page.getByRole('button', { name: 'Show the change list' }).click()
    await expect(page.locator('.dg-register')).toContainText('Enrich')
    await expect(page.locator('.dg-register')).toContainText('Reject')
    await expect(page.locator('.dg-register .reghead').first()).toContainText('Nodes')
    // A glyph per status, not colour alone.
    await expect(page.locator('.dg-legend .lgchip')).toHaveCount(4)
  } finally {
    await closeSession(session)
  }
})

test('focus hides the untouched part and says how much', async () => {
  const session = await openSession()
  const { page } = session
  try {
    await expect(paneLabel(page, 'right')).toContainText('pipeline-v2.mmd', {
      timeout: 15000
    })
    await setViewOption(page, DIAGRAM)
    await setViewOption(page, 'Split view', false)
    await expect(page.locator('.dg-stage svg')).toHaveCount(1, { timeout: 20000 })

    await expect(page.locator('.dg-hidden')).toContainText('unchanged hidden', { timeout: 20000 })
    await setViewOption(page, 'Focus on changes', false)
    await expect(page.locator('.dg-hidden')).toHaveCount(0)
    await expect(page.locator('.dg-stage svg')).toHaveCount(1)
  } finally {
    await closeSession(session)
  }
})

test('turning the toggle off returns to the text diff', async () => {
  const session = await openSession()
  const { page } = session
  try {
    await expect(paneLabel(page, 'right')).toContainText('pipeline-v2.mmd', {
      timeout: 15000
    })
    await setViewOption(page, DIAGRAM)
    await expect(page.locator('.dg-stage svg')).not.toHaveCount(0, { timeout: 20000 })
    await setViewOption(page, DIAGRAM, false)
    await expect(page.locator('.monaco-diff-editor')).toBeVisible({ timeout: 15000 })
    await expect(page.locator('.dgv')).toHaveCount(0)
  } finally {
    await closeSession(session)
  }
})

// The point is that the stage GAINS the rail's room, not merely that the rail goes.
test('the change list collapses and hands its width to the diagram', async () => {
  const session = await openSession()
  const { page } = session
  try {
    await expect(paneLabel(page, 'right')).toContainText('pipeline-v2.mmd', {
      timeout: 15000
    })
    await setViewOption(page, DIAGRAM)
    await expect(page.locator('.dg-stage svg').first()).toBeVisible({ timeout: 20000 })

    const stageWidth = async (): Promise<number> => (await boxOf(page.locator('.dg-stage'))).width
    await expect(page.locator('.dg-register')).toHaveCount(0)
    const full = await stageWidth()

    await page.getByRole('button', { name: 'Show the change list' }).click()
    await expect(page.locator('.dg-register')).toContainText('Enrich')
    const railWidth = (await boxOf(page.locator('.dg-register'))).width
    expect(railWidth).toBeGreaterThan(0)
    expect(await stageWidth()).toBeLessThan(full - railWidth + 2)

    await page.getByRole('button', { name: 'Hide the change list' }).click()
    await expect(page.locator('.dg-register')).toHaveCount(0)
    expect(Math.abs((await stageWidth()) - full)).toBeLessThanOrEqual(2)
  } finally {
    await closeSession(session)
  }
})

// The Diagram checkbox sat between two conditional rows, so each press slid it under the cursor.
test('the Diagram toggle keeps its position when pressed', async () => {
  const session = await openSession()
  const { page } = session
  try {
    const panel = await openViewMenu(page)
    // Anchored: an unavailable row's name carries its reason, which mentions "diagram".
    const toggle = panel.getByRole('checkbox', { name: DIAGRAM })
    await expect(toggle).toBeVisible({ timeout: 15000 })

    // Its own box: the label text is the same either way.
    const toggleX = async (): Promise<number> => Math.round((await boxOf(toggle)).x)
    const checkedX = await toggleX()

    await toggle.uncheck()
    await expect(panel.getByRole('checkbox', { name: 'Ignore whitespace' })).toBeVisible()
    expect(
      Math.abs((await toggleX()) - checkedX),
      'unchecking must not slide the control'
    ).toBeLessThanOrEqual(1)

    await toggle.check()
    await expect(panel.getByRole('checkbox', { name: 'Focus on changes' })).toBeVisible()
    expect(Math.abs((await toggleX()) - checkedX)).toBeLessThanOrEqual(1)
  } finally {
    await closeSession(session)
  }
})

test('switching Split view does not move the diagram', async () => {
  const session = await openSession()
  const { page } = session
  try {
    await expect(paneLabel(page, 'right')).toContainText('pipeline-v2.mmd', { timeout: 15000 })
    await setViewOption(page, DIAGRAM)
    await expect(page.locator('.dg-stage svg')).toHaveCount(2, { timeout: 20000 })
    const stageTop = async (): Promise<number> =>
      Math.round((await boxOf(page.locator('.dg-stage'))).y)
    const split = await stageTop()
    await expect(page.locator('.status-band')).toContainText('laid out')

    await setViewOption(page, 'Split view', false)
    await expect(page.locator('.dg-stage svg')).toHaveCount(1, { timeout: 20000 })
    expect(await stageTop()).toBe(split)
  } finally {
    await closeSession(session)
  }
})
