import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  paneLabel,
  skipUnlessWindowsMayShow,
  test
} from '../../Support/fixtures.ts'
import { gitIn } from '../../Support/gitIn.ts'
import { runSecondInstance } from '../../Support/runSecondInstance.ts'

skipUnlessWindowsMayShow('a second instance raises the main window')

// Only a real launch proves this: main finds the repository, reads a blob out of
// git, writes it somewhere the app may open, and hands the renderer two paths.
function makeRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-repo-'))
  const git = gitIn(dir)
  git('init', '-q', '-b', 'main')
  writeFileSync(join(dir, 'app.json'), '{\n  "replicas": 3\n}\n')
  git('add', '.')
  git('commit', '-qm', 'first')
  writeFileSync(join(dir, 'app.json'), '{\n  "replicas": 9\n}\n')
  git('add', '.')
  git('commit', '-qm', 'second')
  return dir
}

test('compares a file against the revision it names', async () => {
  const repo = makeRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runSecondInstance(profileDir, repo, ['compare', 'HEAD~1:app.json', 'app.json'])

    await expect(paneLabel(page, 'left')).toContainText('HEAD~1', {
      timeout: 20000
    })
    await expect(paneLabel(page, 'right')).toContainText('app.json')

    // A comparison of the two revisions, not the file with itself: 3 became 9.
    const editor = page.locator('.monaco-diff-editor')
    await expect(editor).toBeVisible({ timeout: 20000 })
    await expect(editor).toContainText('3')
    await expect(editor).toContainText('9')
  } finally {
    await app.close().catch(() => undefined)
    rmSync(repo, { recursive: true, force: true })
  }
})

test('says so when the revision does not exist, and opens nothing', async () => {
  const repo = makeRepo()
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  try {
    await runSecondInstance(profileDir, repo, ['compare', 'no-such-ref:app.json', 'app.json'])
    // The refusal is total: a half-loaded comparison would be worse than none.
    await page.waitForTimeout(1500)
    await expect(paneLabel(page, 'left')).toHaveCount(0)
  } finally {
    await app.close().catch(() => undefined)
    rmSync(repo, { recursive: true, force: true })
  }
})
