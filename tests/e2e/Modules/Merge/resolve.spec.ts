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
import { type Side, mergeInConflict } from '../../Support/mergeInConflict.ts'
import { runMergetool } from '../../Support/runMergetool.ts'
import { boxOf } from '../../Support/boxOf.ts'

skipUnlessWindowsMayShow('a second instance raises the main window')

interface ConflictedFile {
  readonly dir: string
  readonly file: string
}

function conflictIn(
  prefix: string,
  fileName: string,
  body: (side: Side) => string
): ConflictedFile {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  const git = gitIn(dir)
  const file = join(dir, fileName)
  git('init', '-q', '-b', 'main')
  mergeInConflict(git, (side) => {
    writeFileSync(file, body(side))
  })
  return { dir, file }
}

// Only a real launch proves the chain: main reads $MERGED, the renderer resolves,
// and main writes the path it has held since.
const conflictedRepo = (): ConflictedFile =>
  conflictIn('diffbro-merge-', 'app.txt', (side) => `one\n${side}\nthree\n`)

test('resolves a real conflict and writes the merged file back', async () => {
  const { dir, file } = conflictedRepo()
  expect(readFileSync(file, 'utf8')).toContain('<<<<<<<')

  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)

    const view = page.locator('.merge-view')
    await expect(view).toBeVisible({ timeout: 20000 })
    await expect(page.locator('.merge-pane')).toHaveCount(3)

    // Nothing may be written while a region is still undecided.
    const save = page.getByTestId('merge-save')
    await expect(save).toBeDisabled()

    await page.getByTestId('merge-take-theirs').click()
    await expect(save).toBeEnabled()
    await save.click()
    await expect(view).toHaveCount(0, { timeout: 10000 })

    const merged = readFileSync(file, 'utf8')
    expect(merged).toBe('one\ntheirs\nthree\n')
    expect(merged).not.toContain('<<<<<<<')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

test('declining leaves the file exactly as git left it', async () => {
  const { dir, file } = conflictedRepo()
  const before = readFileSync(file)
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.locator('.merge-view')).toHaveCount(0)

    expect(readFileSync(file).equals(before)).toBe(true)
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

// git calls the tool for a binary conflict too, with no markers; read as text,
// every invalid byte became U+FFFD and one click wrote that over the file.
test('refuses a binary conflict instead of destroying it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-merge-bin-'))
  const file = join(dir, 'blob.bin')
  const bytes = Buffer.from([0x00, 0x01, 0x02, 0x07, 0xff, 0xfe, 0x00, 0x0a])
  writeFileSync(file, bytes)
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await page.waitForTimeout(1500)
    await expect(page.locator('.merge-view')).toHaveCount(0)
    expect(readFileSync(file).equals(bytes)).toBe(true)
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

// No markers is not "already resolved": it is a file this tool has no business rewriting.
test('refuses a file with no conflict markers', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-merge-plain-'))
  const file = join(dir, 'plain.txt')
  writeFileSync(file, 'nothing to resolve\n')
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await page.waitForTimeout(1500)
    await expect(page.locator('.merge-view')).toHaveCount(0)
    expect(readFileSync(file, 'utf8')).toBe('nothing to resolve\n')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

test('keeps one Save on screen, says Yours, and rules the takes for all off from the rest', async () => {
  const { dir, file } = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    await expect(page.locator('.toolbar [data-action="save"]')).toHaveCount(0)
    await expect(page.locator('.toolbar .group.actions')).toHaveCount(0)
    await expect(page.locator('.toolbar [aria-haspopup]').first()).toBeVisible()
    await expect(page.locator('.btn-primary:visible')).toHaveText(['Save the merge'])

    const takes = page.locator('.merge-actions > .merge-count ~ *')
    await expect(takes).toHaveText([
      'Yours',
      'Theirs',
      'Both',
      'Neither',
      '',
      'All yours',
      'All theirs'
    ])
    const rule = page.locator('.merge-actions .divider')
    await expect(rule).toHaveCount(1)
    const [neither, ruled, allYours] = await Promise.all([
      boxOf(page.getByTestId('merge-take-neither')),
      boxOf(rule),
      boxOf(page.getByTestId('merge-all-ours'))
    ])
    expect(ruled.width).toBe(1)
    expect(ruled.height).toBe(20)
    expect(ruled.x).toBeGreaterThan(neither.x + neither.width)
    expect(allYours.x).toBeGreaterThan(ruled.x + ruled.width)
    await expect(page.locator('.merge-head')).toHaveText([
      /^\s*Yours/,
      /^\s*Result\s*edit here\s*$/,
      /^\s*Theirs/
    ])
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

test('takes a side, then lets the reader type the answer neither side had', async () => {
  const { dir, file } = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    // The sides come out of git's index: whole files with no markers.
    const ours = page.locator('.merge-pane').first()
    await expect(ours).toContainText('ours')
    await expect(ours).not.toContainText('<<<<<<<')

    await page.getByTestId('merge-take-ours').click()
    await expect(page.getByTestId('merge-save')).toBeEnabled()

    const mergedEditor = page.locator('.merge-pane.result .merge-editor')
    await mergedEditor.click()
    await page.locator('.merge-pane.result textarea').waitFor()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('one\nhand written\nthree\n')
    await page.getByTestId('merge-save').click()
    await expect(page.locator('.merge-view')).toHaveCount(0, { timeout: 10000 })

    expect(readFileSync(file, 'utf8')).toBe('one\nhand written\nthree\n')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a take button moves that side into the result', async () => {
  const { dir, file } = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    // The result opens as a valid file: no markers anywhere in the view.
    const mergedPane = page.locator('.merge-pane.result')
    await expect(mergedPane).not.toContainText('<<<<<<<')
    await expect(mergedPane).not.toContainText('=======')

    const theirButton = page.getByTestId('merge-take-theirs-0')
    await expect(theirButton).toHaveCount(1)
    await theirButton.click()

    await expect(page.getByTestId('merge-save')).toBeEnabled()
    await page.getByTestId('merge-save').click()
    await expect(page.locator('.merge-view')).toHaveCount(0, { timeout: 10000 })
    expect(readFileSync(file, 'utf8')).toBe('one\ntheirs\nthree\n')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

// Where git auto-merged a hunk, rebuilding from the markers carries the merged line
// into both sides and the index does not. macOS reports /private/var for /var, which
// once made the relative path fall back silently.
test('reads both sides from the index, not from the markers', async () => {
  // `mode` changes on THEIR side alone and auto-merges; `value` conflicts. The
  // unchanged lines between keep git from folding them into one hunk.
  const { dir, file } = conflictIn(
    'diffbro-merge-idx-',
    'app.txt',
    (side) =>
      `value: ${side}\nkeep one\nkeep two\nkeep three\nmode: ${side === 'theirs' ? 'safe' : 'fast'}\n`
  )

  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    await expect(page.locator('.merge-pane').first()).toContainText('mode: fast')
    await expect(page.locator('.merge-pane').last()).toContainText('mode: safe')
    await expect(page.locator('.merge-pane.result')).toContainText('mode: safe')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

// A resolver that still demands a click after the typing has not accepted the edit.
test('typing in a conflict is itself the answer to it', async () => {
  const { dir, file } = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    const save = page.getByTestId('merge-save')
    await expect(save).toBeDisabled()

    const mergedEditor = page.locator('.merge-pane.result .merge-editor')
    await mergedEditor.click()
    await page.locator('.merge-pane.result textarea').waitFor()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('one\nboth of us were wrong\nthree\n')

    await expect(save).toBeEnabled()
    await save.click()
    await expect(page.locator('.merge-view')).toHaveCount(0, { timeout: 10000 })
    expect(readFileSync(file, 'utf8')).toBe('one\nboth of us were wrong\nthree\n')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

test('names the branches the two sides come from', async () => {
  const { dir, file } = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })
    await expect(page.locator('.merge-pane').first()).toContainText('main')
    await expect(page.locator('.merge-pane').last()).toContainText('feature')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

// The grips are grid children; given tracks of their own they wrapped Theirs onto a second row.
test('the three panes fill one full-height row', async () => {
  const { dir, file } = conflictedRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    const row = await boxOf(page.locator('.merge-panes'))
    const panes = await page.locator('.merge-pane').all()
    let spanned = 0
    for (const pane of panes) {
      const box = await boxOf(pane)
      expect(Math.abs(box.y - row.y)).toBeLessThan(2)
      expect(Math.abs(box.height - row.height)).toBeLessThan(2)
      spanned += box.width
    }
    expect(Math.abs(spanned - row.width)).toBeLessThan(4)
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the panes can be widened, and the split is remembered', async () => {
  const { dir, file } = conflictedRepo()
  const profileDir = freshProfileDir()
  let app = await launchApp(profileDir)
  let page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    const ours = page.locator('.merge-pane').first()
    const before = (await boxOf(ours)).width
    const grip = page.locator('.merge-grip').first()
    const box = await boxOf(grip)
    await page.mouse.move(box.x, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + 220, box.y + box.height / 2, { steps: 8 })
    await page.mouse.up()

    const after = (await boxOf(ours)).width
    expect(after).toBeGreaterThan(before + 100)

    await app.close()
    app = await launchApp(profileDir)
    page = await firstReadyPage(app)
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })
    const restored = (await boxOf(page.locator('.merge-pane').first())).width
    expect(Math.abs(restored - after)).toBeLessThan(24)
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

const DELETED_SIDE: Record<Side, string> = {
  base: 'head\nmiddle\ntail\n',
  theirs: 'head\nthey rewrote it\ntail\n',
  ours: 'head\ntail\n'
}

// Ours DELETED the lines: an insertion point Monaco cannot tell from a one-line
// region. Read as a line, taking theirs wrote over the next stable line.
const deletedSideRepo = (): ConflictedFile =>
  conflictIn('diffbro-merge-del-', 'app.txt', (side) => DELETED_SIDE[side])

test('takes their side into a region ours emptied without eating the next line', async () => {
  const { dir, file } = deletedSideRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    await page.getByTestId('merge-take-theirs').click()
    await page.getByTestId('merge-save').click()
    await expect(page.locator('.merge-view')).toHaveCount(0, { timeout: 10000 })

    expect(readFileSync(file, 'utf8')).toBe('head\nthey rewrote it\ntail\n')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

// Once answered it is no longer an insertion point, so a second answer must REPLACE the first.
test('lets the reader change their mind about a region ours emptied', async () => {
  const { dir, file } = deletedSideRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    await page.getByTestId('merge-take-theirs').click()
    await page.getByTestId('merge-take-ours').click()
    await page.getByTestId('merge-save').click()
    await expect(page.locator('.merge-view')).toHaveCount(0, { timeout: 10000 })

    expect(readFileSync(file, 'utf8')).toBe('head\ntail\n')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

// With only three unchanged lines git folds the two changes into one hunk.
const KEEP = Array.from({ length: 9 }, (_slot, index) => `keep ${String(index + 1)}`).join('\n')

// Answering the second conflict first is where a stale line number would show.
test('resolves two conflicts out of order without disturbing either', async () => {
  const { dir, file } = conflictIn(
    'diffbro-merge-two-',
    'app.txt',
    (side) => `top\nA ${side}\n${KEEP}\nB ${side}\nbottom\n`
  )

  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    await page.getByTestId('merge-next').click()
    await page.getByTestId('merge-take-theirs').click()
    await page.getByTestId('merge-prev').click()
    await page.getByTestId('merge-take-ours').click()

    await page.getByTestId('merge-save').click()
    await expect(page.locator('.merge-view')).toHaveCount(0, { timeout: 10000 })
    expect(readFileSync(file, 'utf8')).toBe(`top\nA ours\n${KEEP}\nB theirs\nbottom\n`)
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

// A tool that reformats what it resolves is not trusted twice, and only the bytes show it.
function endingsRepo(body: (side: Side) => string): ConflictedFile {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-merge-eol-'))
  const git = gitIn(dir)
  const file = join(dir, 'app.txt')
  git('init', '-q', '-b', 'main')
  // So what is written is what git stores and hands back.
  git('config', 'core.autocrlf', 'false')
  mergeInConflict(git, (side) => {
    writeFileSync(file, body(side))
  })
  return { dir, file }
}

test('writes a CRLF file back with CRLF', async () => {
  const { dir, file } = endingsRepo((side) => `one\r\n${side}\r\nthree\r\n`)
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })
    await page.getByTestId('merge-take-theirs').click()
    await page.getByTestId('merge-save').click()
    await expect(page.locator('.merge-view')).toHaveCount(0, { timeout: 10000 })

    const merged = readFileSync(file, 'utf8')
    expect(merged).toBe('one\r\ntheirs\r\nthree\r\n')
    expect(merged).not.toMatch(/[^\r]\n/)
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

test('leaves a file that ended without a newline ending without one', async () => {
  const { dir, file } = endingsRepo((side) => `one\n${side}\nthree`)
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })
    await page.getByTestId('merge-take-theirs').click()
    await page.getByTestId('merge-save').click()
    await expect(page.locator('.merge-view')).toHaveCount(0, { timeout: 10000 })

    expect(readFileSync(file, 'utf8')).toBe('one\ntheirs\nthree')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

// Ours deleted the lines, so there is no chevron; the typed answer left Save locked.
test('takes a typed answer in a region ours emptied', async () => {
  const { dir, file } = deletedSideRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    const save = page.getByTestId('merge-save')
    await expect(save).toBeDisabled()

    const mergedEditor = page.locator('.merge-pane.result .merge-editor')
    await mergedEditor.click()
    await page.locator('.merge-pane.result textarea').waitFor()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('head\nneither of you\ntail\n')

    await expect(save).toBeEnabled()
    await save.click()
    await expect(page.locator('.merge-view')).toHaveCount(0, { timeout: 10000 })
    expect(readFileSync(file, 'utf8')).toBe('head\nneither of you\ntail\n')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

// Undo restores the lines, so a region cached as an insertion point got both sides.
test('answers a region again after undoing a Neither', async () => {
  const { dir, file } = deletedSideRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    await page.getByTestId('merge-take-theirs').click()
    const mergedEditor = page.locator('.merge-pane.result .merge-editor')
    await mergedEditor.click()
    await page.locator('.merge-pane.result textarea').waitFor()
    await page.keyboard.press('ControlOrMeta+z')
    await page.getByTestId('merge-take-theirs').click()

    await page.getByTestId('merge-save').click()
    await expect(page.locator('.merge-view')).toHaveCount(0, { timeout: 10000 })

    const merged = readFileSync(file, 'utf8')
    expect(merged).toBe('head\nthey rewrote it\ntail\n')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})

// Built, not written literally, so this spec is not itself full of conflict markers.
const EXAMPLE = [
  '<'.repeat(7) + ' HEAD',
  'the left side',
  '='.repeat(7),
  'the right side',
  '>'.repeat(7) + ' other'
]

const proseDoc = (setting: string): string =>
  ['# how a conflict looks', '', ...EXAMPLE, '', `setting = ${setting}`, 'trailer', ''].join('\n')

// git never writes markers into the index, so the pristine sides say which blocks it wrote.
test('leaves marker-shaped prose alone and offers only the real conflict', async () => {
  const { dir, file } = conflictIn('diffbro-merge-prose-', 'doc.md', proseDoc)

  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runMergetool(profileDir, dir, file)
    await expect(page.locator('.merge-view')).toBeVisible({ timeout: 20000 })

    await expect(page.locator('.merge-count')).toHaveText('1 conflict left')

    await page.getByTestId('merge-take-theirs').click()
    await page.getByTestId('merge-save').click()
    await expect(page.locator('.merge-view')).toHaveCount(0, { timeout: 10000 })

    expect(readFileSync(file, 'utf8')).toBe(proseDoc('theirs'))
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})
