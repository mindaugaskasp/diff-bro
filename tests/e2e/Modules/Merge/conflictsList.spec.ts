import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileText } from '../../Support/fileText.ts'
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
import { boxOf } from '../../Support/boxOf.ts'

skipUnlessWindowsMayShow('a second instance raises the main window')

// The enumeration is a git call in main and the walk spans separate launches.
const NAMES = ['alpha.txt', 'beta.txt', 'gamma.txt']

interface Repo {
  readonly dir: string
  readonly path: (name: string) => string
}

function conflictedRepo(): Repo {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-walk-'))
  const git = gitIn(dir)
  git('init', '-q', '-b', 'main')
  mergeInConflict(git, (side) => {
    for (const name of NAMES) writeFileSync(join(dir, name), `one\n${side}\nthree\n`)
  })
  return { dir, path: (name) => join(dir, name) }
}

// The launcher polls for this beside $MERGED; `written` tells git the file was resolved.
const sentinel = (file: string): string => `${file}.diffbro-merge-done`

test('opens the list of every conflicted file before the merge', async () => {
  const repo = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, repo.dir, repo.path('alpha.txt'))

    const dialog = page.getByTestId('conflicts-dialog')
    await expect(dialog).toBeVisible({ timeout: 20000 })
    for (const name of NAMES) {
      await expect(page.getByTestId(`conflict-row-${name}`)).toBeVisible()
    }
    await expect(page.locator('.merge-view')).toBeVisible()
  } finally {
    await app.close().catch(() => undefined)
    rmSync(repo.dir, { recursive: true, force: true })
  }
})

// Main computes the path from the repo root plus the row's index; the renderer names no file.
test('answers a file out of git’s order, from its row', async () => {
  const repo = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, repo.dir, repo.path('alpha.txt'))
    await expect(page.getByTestId('conflicts-dialog')).toBeVisible({ timeout: 20000 })

    // The row's answers stay quiet until the row is pointed at.
    await page.getByTestId('conflict-row-gamma.txt').hover()
    await page.getByTestId('conflict-theirs-gamma.txt').click()

    await expect
      .poll(() => fileText(repo.path('gamma.txt')), { timeout: 10000 })
      .toBe('one\ntheirs\nthree\n')
    expect(readFileSync(repo.path('alpha.txt'), 'utf8')).toContain('<<<<<<<')

    const row = page.getByTestId('conflict-row-gamma.txt')
    await expect(row).toHaveClass(/done/)
  } finally {
    await app.close().catch(() => undefined)
    rmSync(repo.dir, { recursive: true, force: true })
  }
})

// Refused by the marker guard with no sentinel, `git mergetool` would wait out two hours.
test('a relaunch for an already-answered file releases git without a window', async () => {
  const repo = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, repo.dir, repo.path('alpha.txt'))
    await expect(page.getByTestId('conflicts-dialog')).toBeVisible({ timeout: 20000 })
    await page.getByTestId('conflict-row-gamma.txt').hover()
    await page.getByTestId('conflict-theirs-gamma.txt').click()
    await expect(page.getByTestId('conflict-row-gamma.txt')).toHaveClass(/done/, { timeout: 10000 })

    const gamma = repo.path('gamma.txt')
    rmSync(sentinel(gamma), { force: true })
    await runMergetool(profileDir, repo.dir, gamma)

    await expect.poll(() => existsSync(sentinel(gamma)), { timeout: 10000 }).toBe(true)
    expect(readFileSync(sentinel(gamma), 'utf8')).toBe('written')
    // Still on alpha: the relaunch never became a view of its own.
    await expect(page.getByTestId('merge-walk')).toContainText('1 of 3')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(repo.dir, { recursive: true, force: true })
  }
})

test('closing the list keeps the merge alive, and the walk chip reopens it', async () => {
  const repo = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, repo.dir, repo.path('alpha.txt'))
    const dialog = page.getByTestId('conflicts-dialog')
    await expect(dialog).toBeVisible({ timeout: 20000 })

    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(page.locator('.merge-view')).toBeVisible()

    const chip = page.getByTestId('merge-walk')
    const faceAlpha = (): Promise<number> =>
      chip.evaluate((element) => {
        const color = getComputedStyle(element).backgroundColor
        const alpha = /[/,]\s*([\d.]+)\)$/.exec(color)
        return alpha?.[1] === undefined ? 1 : Number(alpha[1])
      })
    await page.mouse.move(640, 500)
    expect(await faceAlpha()).toBe(0)
    await chip.hover()
    const hovered = await faceAlpha()
    expect(hovered).toBeGreaterThan(0)
    await page.mouse.down()
    expect(await faceAlpha()).toBeGreaterThan(hovered)
    await page.mouse.up()
    await expect(dialog).toBeVisible()

    await page.getByTestId('conflicts-close').click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByTestId('toolbar-conflicts')).toBeVisible()
    await page.getByTestId('toolbar-conflicts').click()
    await expect(dialog).toBeVisible()
  } finally {
    await app.close().catch(() => undefined)
    rmSync(repo.dir, { recursive: true, force: true })
  }
})

// The write goes to that row, checked against git's unmerged list on the way in.
test('opens another row in the three-way view and saves that file', async () => {
  const repo = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, repo.dir, repo.path('alpha.txt'))
    await expect(page.getByTestId('conflicts-dialog')).toBeVisible({ timeout: 20000 })

    await page.getByTestId('conflict-row-beta.txt').click()
    await expect(page.getByTestId('conflicts-dialog')).toHaveCount(0)
    await expect(page.locator('.merge-view')).toBeVisible()
    await expect(page.locator('.merge-file')).toHaveText('beta.txt')

    await page.getByTestId('merge-take-ours').click()
    const save = page.getByTestId('merge-save')
    await expect(save).toBeEnabled()
    await save.click()

    await expect
      .poll(() => fileText(repo.path('beta.txt')), { timeout: 10000 })
      .toBe('one\nours\nthree\n')
    // Saving returns the reader to the list, where the remaining work is.
    await expect(page.getByTestId('conflicts-dialog')).toBeVisible({ timeout: 10000 })
  } finally {
    await app.close().catch(() => undefined)
    rmSync(repo.dir, { recursive: true, force: true })
  }
})

// Monaco's glyph margin exists only on an editor's left edge and no key reaches it.
test('the take buttons sit on the panes’ inner edges, against the result', async () => {
  const repo = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, repo.dir, repo.path('alpha.txt'))
    await expect(page.getByTestId('conflicts-dialog')).toBeVisible({ timeout: 20000 })
    await page.keyboard.press('Escape')

    const ours = page.getByTestId('merge-take-ours-0')
    const theirs = page.getByTestId('merge-take-theirs-0')
    await expect(ours).toBeVisible()
    await expect(theirs).toBeVisible()

    const panes = page.locator('.merge-pane')
    const [oursPane, middlePane, theirsPane] = await Promise.all([
      boxOf(panes.nth(0)),
      boxOf(panes.nth(1)),
      boxOf(panes.nth(2))
    ])
    const oursBox = await boxOf(ours)
    const theirsBox = await boxOf(theirs)

    expect(Math.abs(oursBox.x + oursBox.width / 2 - oursPane.x - oursPane.width)).toBeLessThan(4)
    expect(Math.abs(theirsBox.x + theirsBox.width / 2 - theirsPane.x)).toBeLessThan(4)
    // Not out at the window's edge, where the glyph margin put the ours chevron.
    expect(oursBox.x).toBeGreaterThan(middlePane.x - 40)

    await theirs.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('merge-save')).toBeEnabled()
  } finally {
    await app.close().catch(() => undefined)
    rmSync(repo.dir, { recursive: true, force: true })
  }
})

// The launch's own file is pre-selected; saving it once never released the launcher.
test('resolving the launch’s own file from the list still releases git', async () => {
  const repo = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  const alpha = repo.path('alpha.txt')
  try {
    rmSync(sentinel(alpha), { force: true })
    await runMergetool(profileDir, repo.dir, alpha)
    await expect(page.getByTestId('conflicts-dialog')).toBeVisible({ timeout: 20000 })

    await page.getByTestId('conflicts-resolve').click()
    await expect(page.locator('.merge-file')).toHaveText('alpha.txt')
    await page.getByTestId('merge-take-ours').click()
    await page.getByTestId('merge-save').click()

    await expect.poll(() => existsSync(sentinel(alpha)), { timeout: 10000 }).toBe(true)
    expect(readFileSync(sentinel(alpha), 'utf8')).toBe('written')
    expect(readFileSync(alpha, 'utf8')).toBe('one\nours\nthree\n')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(repo.dir, { recursive: true, force: true })
  }
})

// The previous repository's row stayed armed, and Save wrote that file with this one's text.
test('a launch outside any repository cannot write the previous one’s file', async () => {
  const repo = conflictedRepo()
  const loose = mkdtempSync(join(tmpdir(), 'diffbro-loose-'))
  const loosePath = join(loose, 'loose.txt')
  writeFileSync(
    loosePath,
    'top\n<<<<<<< HEAD\nLOOSE-OURS\n=======\nLOOSE-THEIRS\n>>>>>>> x\nbottom\n'
  )
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, repo.dir, repo.path('alpha.txt'))
    await expect(page.getByTestId('conflicts-dialog')).toBeVisible({ timeout: 20000 })
    await page.getByTestId('conflict-row-beta.txt').click()
    await expect(page.locator('.merge-file')).toHaveText('beta.txt')

    const betaBefore = readFileSync(repo.path('beta.txt'), 'utf8')
    await runMergetool(profileDir, loose, loosePath)
    await expect(page.locator('.merge-file')).toHaveText('loose.txt', { timeout: 20000 })
    await page.getByTestId('merge-take-theirs').click()
    await page.getByTestId('merge-save').click()

    await expect
      .poll(() => fileText(loosePath), { timeout: 10000 })
      .toBe('top\nLOOSE-THEIRS\nbottom\n')
    expect(readFileSync(repo.path('beta.txt'), 'utf8')).toBe(betaBefore)
  } finally {
    await app.close().catch(() => undefined)
    rmSync(repo.dir, { recursive: true, force: true })
    rmSync(loose, { recursive: true, force: true })
  }
})
