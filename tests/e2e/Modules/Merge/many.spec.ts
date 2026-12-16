import type { Page } from '@playwright/test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  skipUnlessWindowsMayShow,
  test
} from '../../Support/fixtures.ts'
import { gitIn } from '../../Support/gitIn.ts'
import { mergeInConflict } from '../../Support/mergeInConflict.ts'
import { runMergetool } from '../../Support/runMergetool.ts'

skipUnlessWindowsMayShow('a second instance raises the main window')

// An ordinary rebase: git launches the tool once per file, and the tab cap is sixteen.
const FILES = 30

function bigConflict(): { dir: string; names: string[] } {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-many-'))
  const git = gitIn(dir)
  const names = Array.from(
    { length: FILES },
    (_slot, index) => `file-${String(index).padStart(2, '0')}.txt`
  )
  git('init', '-q', '-b', 'main')
  mergeInConflict(git, (side) => {
    for (const name of names) {
      writeFileSync(join(dir, name), `one\n${side === 'base' ? side : `${side} ${name}`}\nthree\n`)
    }
  })
  return { dir, names }
}

interface WalkStep {
  readonly profileDir: string
  readonly dir: string
  readonly i: number
  readonly name: string
}

async function answerFile(page: Page, { profileDir, dir, i, name }: WalkStep): Promise<void> {
  await runMergetool(profileDir, dir, join(dir, name))
  const view = page.locator('.merge-view')
  await expect(view, `file ${String(i)} (${name}) never opened`).toBeVisible({
    timeout: 20000
  })
  // Offered once: thirty launches must not mean thirty modals.
  const conflictList = page.getByTestId('conflicts-dialog')
  if (i === 0) {
    await expect(conflictList, 'the list never opened').toBeVisible({ timeout: 20000 })
    await page.keyboard.press('Escape')
  }
  await expect(conflictList, `file ${String(i)} (${name}) pushed the list back`).toHaveCount(0)
  await expect(page.locator('.merge-file')).toHaveText(name)
  await expect(page.getByTestId('merge-walk')).toHaveText(`${String(i + 1)} of ${String(FILES)}`)

  // Alternating proves both directions rather than a lucky default.
  await page.getByTestId(i % 2 === 1 ? 'merge-take-theirs' : 'merge-take-ours').click()
  await page.getByTestId('merge-save').click()
  await expect(view).toHaveCount(0, { timeout: 10000 })
}

test('walks thirty conflicted files without running out of room', async () => {
  // Thirty Electron launches back to back; the default budget is written for one.
  test.setTimeout(180_000)
  const { dir, names } = bigConflict()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    const tabsBefore = await page.locator('.tab').count()
    for (const [i, name] of names.entries()) {
      await answerFile(page, { profileDir, dir, i, name })
    }

    for (const [i, name] of names.entries()) {
      const expected = i % 2 === 1 ? `theirs ${name}` : `ours ${name}`
      expect(readFileSync(join(dir, name), 'utf8'), name).toBe(`one\n${expected}\nthree\n`)
    }
    // The index is not checked: `git mergetool` stages a file once the tool exits 0,
    // and this drives `diffbro mergetool` directly.

    expect(await page.locator('.tab').count(), 'the walk opened tabs').toBe(tabsBefore)
    expect(await page.locator('.notice').count(), 'a notice appeared').toBe(0)
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})
