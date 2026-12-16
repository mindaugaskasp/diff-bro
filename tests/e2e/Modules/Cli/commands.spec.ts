import { unzipSync } from 'fflate'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { z } from '../../../../src/Shared/Kernel/z.ts'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  paneLabel,
  showPanel,
  skipUnlessWindowsMayShow,
  test
} from '../../Support/fixtures.ts'
import { ELECTRON_BINARY, MAIN_ENTRY, launchEnv } from '../../Support/secondLaunch.ts'

skipUnlessWindowsMayShow('a second instance raises the main window')

// `diffbro` is a SECOND launch: the single-instance lock hands its argv to the
// running app, and nothing listens on a port. Only a real second process proves it.

const EnvelopeSchema = z.object({ format: z.string() })

interface CliOutput {
  readonly code: number | null
  readonly stdout: string
  readonly stderr: string
}

// Run FROM a directory when one is named: the only way to exercise a relative path.
function runCli(profileDir: string, args: readonly string[], cwd?: string): Promise<void> {
  const env = launchEnv(profileDir)
  return new Promise((resolve) => {
    const child = spawn(ELECTRON_BINARY, [MAIN_ENTRY, `--user-data-dir=${profileDir}`, ...args], {
      env,
      stdio: 'ignore',
      ...(cwd === undefined ? {} : { cwd })
    })
    child.on('exit', () => {
      resolve()
    })
    setTimeout(resolve, 8000)
  })
}

// The output is what matters here. Answers are piped in and stdin ended, the way
// `cat x | cmd` gives it; a stream left open makes the read wait forever.
function runCliCapture(
  profileDir: string,
  args: readonly string[],
  answers?: readonly string[]
): Promise<CliOutput> {
  const env = launchEnv(profileDir)
  return new Promise((resolve) => {
    const child = spawn(ELECTRON_BINARY, [MAIN_ENTRY, `--user-data-dir=${profileDir}`, ...args], {
      env
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += String(chunk)
    })
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += String(chunk)
    })
    if (answers !== undefined) child.stdin.end(answers.join('\n') + '\n')
    child.on('exit', (code) => {
      resolve({ code, stdout, stderr })
    })
  })
}

test('`diffbro compare` opens the files in the running app', async () => {
  const profileDir = freshProfileDir()
  const work = mkdtempSync(join(tmpdir(), 'diffbro-cli-'))
  const left = join(work, 'left.json')
  const right = join(work, 'right.json')
  writeFileSync(left, '{"a":1}')
  writeFileSync(right, '{"a":2}')
  const app = await launchApp(profileDir)
  try {
    const page = await firstReadyPage(app)
    await expect(page.locator('.start-surface')).toBeVisible()

    await runCli(profileDir, ['compare', left, right])

    await expect(page.locator('.monaco-diff-editor')).toBeVisible({ timeout: 15000 })
    await expect(paneLabel(page, 'left')).toContainText('left.json')
    await expect(paneLabel(page, 'right')).toContainText('right.json')
  } finally {
    await app.close()
    rmSync(profileDir, { recursive: true, force: true })
    rmSync(work, { recursive: true, force: true })
  }
})

test('`diffbro clipboard save` stores the clipboard and opens it in the editor', async () => {
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  try {
    const page = await firstReadyPage(app)
    await expect(page.locator('.start-surface')).toBeVisible()
    await page.evaluate(() => window.api.copyText('cli-clipboard-body'))

    await runCli(profileDir, ['clipboard', 'save'])

    const editor = page.getByRole('region', { name: /Snippet/i })
    await expect(editor).toBeVisible({ timeout: 15000 })
    // inputValue(), not [value^=…]: v-model sets the property, never the attribute.
    await expect
      .poll(() => editor.locator('input').first().inputValue())
      .toMatch(/^Clipboard - \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/)
    await expect(editor).toContainText('cli-clipboard-body')
  } finally {
    await app.close()
    rmSync(profileDir, { recursive: true, force: true })
  }
})

// A path typed in a shell is not one the app chose: each is refused visibly, the app still running.
test('`diffbro compare` refuses a folder, a binary and a missing path', async () => {
  const profileDir = freshProfileDir()
  const work = mkdtempSync(join(tmpdir(), 'diffbro-cli-bad-'))
  const folder = join(work, 'a-folder')
  const binary = join(work, 'logo.png')
  const missing = join(work, 'not-here.json')
  mkdirSync(folder)
  writeFileSync(binary, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01, 0x02, 0x00]))

  const app = await launchApp(profileDir)
  try {
    const page = await firstReadyPage(app)
    await expect(page.locator('.start-surface')).toBeVisible()

    for (const bad of [folder, binary, missing]) {
      await runCli(profileDir, ['compare', bad])
      await expect(page.locator('.notice, .toast, [role="status"]').first()).toBeVisible({
        timeout: 10000
      })
      await expect(page.locator('.monaco-diff-editor')).toHaveCount(0)
      await page.waitForTimeout(400)
    }

    const good = join(work, 'ok.json')
    writeFileSync(good, '{"ok":1}')
    await runCli(profileDir, ['compare', good, good])
    await expect(paneLabel(page, 'left')).toContainText('ok.json')
  } finally {
    await app.close()
    rmSync(profileDir, { recursive: true, force: true })
    rmSync(work, { recursive: true, force: true })
  }
})

test('`diffbro help` prints without opening a window', async () => {
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  try {
    const page = await firstReadyPage(app)
    const before = app.windows().length
    const out = await runCliCapture(profileDir, ['help'])
    expect(out.stdout).toContain('diffbro compare')
    expect(out.code).toBe(0)

    const detail = await runCliCapture(profileDir, ['help', 'clipboard'])
    expect(detail.stdout).toContain('after the date and time it was saved')

    const bad = await runCliCapture(profileDir, ['frobnicate'])
    expect(bad.code).toBe(1)
    expect(bad.stderr).toContain('Unknown command')

    expect(app.windows().length).toBe(before)
    await expect(page.locator('.monaco-diff-editor')).toHaveCount(0)
  } finally {
    await app.close()
    rmSync(profileDir, { recursive: true, force: true })
  }
})

// With no file the raised window is the whole answer: no half-loaded comparison or pending command.
test('`diffbro open` raises the app without touching the comparison', async () => {
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  try {
    const page = await firstReadyPage(app)
    await expect(page.locator('.start-surface')).toBeVisible()

    await runCli(profileDir, ['open'])

    await expect(page.locator('.start-surface')).toBeVisible()
    await expect(page.locator('.monaco-diff-editor')).toHaveCount(0)
    await expect(paneLabel(page, 'left')).toHaveCount(0)
  } finally {
    await app.close()
    rmSync(profileDir, { recursive: true, force: true })
  }
})

test('`diffbro open <file>` opens it as an unsaved snippet', async () => {
  const profileDir = freshProfileDir()
  const work = mkdtempSync(join(tmpdir(), 'diffbro-cli-'))
  const only = join(work, 'only.json')
  writeFileSync(only, '{"a":1}')
  const app = await launchApp(profileDir)
  try {
    const page = await firstReadyPage(app)
    await expect(page.locator('.start-surface')).toBeVisible()

    await runCli(profileDir, ['open', only])

    const doc = page.getByRole('region', { name: 'New snippet' })
    await expect(doc.getByPlaceholder('Snippet name…')).toHaveValue('only.json', { timeout: 15000 })
    await expect(page.locator('.monaco-diff-editor')).toHaveCount(0)
  } finally {
    await app.close()
    rmSync(profileDir, { recursive: true, force: true })
    rmSync(work, { recursive: true, force: true })
  }
})

// The bundle is assembled in the renderer, so the running window asks for the passphrase.
test('`diffbro backup <path>` seals to the path the terminal named', async () => {
  const profileDir = freshProfileDir()
  const work = mkdtempSync(join(tmpdir(), 'diffbro-cli-'))
  const target = join(work, 'state.zip')
  const app = await launchApp(profileDir)
  try {
    const page = await firstReadyPage(app)
    await expect(page.locator('.start-surface')).toBeVisible()

    await runCli(profileDir, ['backup', target])

    const dialog = page.getByRole('dialog', { name: 'Back up configuration' })
    await expect(dialog).toBeVisible({ timeout: 15000 })
    // Nobody should type a passphrase for a path they cannot see.
    await expect(dialog.locator('.dest')).toContainText(target)

    await dialog.locator('input[type="password"]').fill('a-long-enough-passphrase')
    await dialog
      .getByRole('button', { name: /Back up|Save|Confirm/ })
      .first()
      .click()
    await expect(dialog).toHaveCount(0, { timeout: 15000 })

    await expect.poll(() => existsSync(target), { timeout: 15000 }).toBe(true)
    const files = unzipSync(new Uint8Array(readFileSync(target)))
    expect(Object.keys(files)).toEqual(['diffbro-backup.diffbroconf'])
    const sealed = files['diffbro-backup.diffbroconf']
    if (sealed === undefined) throw new Error('the backup holds no sealed file')
    // A sealed envelope, not the plaintext bundle.
    const blob = Buffer.from(sealed).toString('utf8')
    const envelope = EnvelopeSchema.parse(JSON.parse(Buffer.from(blob, 'base64').toString('utf8')))
    expect(envelope.format).toBe('diffbro-config/1')
  } finally {
    await app.close()
    rmSync(profileDir, { recursive: true, force: true })
    rmSync(work, { recursive: true, force: true })
  }
})

// A pipe is not a TTY, so this drives the piped path; the interactive one is unit-tested
// (tests/Characterisation/Cli). Only a launch proves the draft crosses the single-instance lock.
test('`diffbro create snippet -i` saves a piped body under the flags it was given', async () => {
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  try {
    const page = await firstReadyPage(app)
    await showPanel(page, 'snippets')
    const before = await page.locator('.snippets-section .row').count()

    const out = await runCliCapture(
      profileDir,
      ['create', 'snippet', '-i', '--name', 'Written from the shell', '--syntax', 'sql'],
      ['select 1;', 'select 2;']
    )
    // Prompts go to stderr, so a redirect captures the answer and never the questions.
    expect(out.stdout).toContain('Handed to Diff Bro')
    expect(out.stdout).toContain('Written from the shell')
    expect(out.stdout).toContain('2 lines')
    expect(out.stdout).not.toContain('(optional)')

    const row = page
      .locator('.snippets-section .row', { hasText: 'Written from the shell' })
      .first()
    await expect(row).toBeVisible({ timeout: 15000 })
    expect(await page.locator('.snippets-section .row').count()).toBe(before + 1)

    await row.click()
    const view = page.getByRole('region', { name: 'Snippet', exact: true })
    await expect(view).toContainText('select 1;')
    await expect(view).toContainText('select 2;')
    await expect(view).toContainText('cli')
  } finally {
    await app.close()
    rmSync(profileDir, { recursive: true, force: true })
  }
})

// Piped in, every byte is the body, not an answer: reading answers once saved the wrong thing.
test('`diffbro create snippet -i` takes a piped body and flags without asking', async () => {
  const profileDir = freshProfileDir()
  const app = await launchApp(profileDir)
  try {
    const page = await firstReadyPage(app)
    const out = await runCliCapture(
      profileDir,
      ['create', 'snippet', '-i', '--name', 'Piped schema', '--syntax', 'sql', '--tag', 'db'],
      ['create table t (id int);', 'select 1;']
    )
    // Matched on the prompt, not "Name": Linux Chromium logs `NameHasOwner` to stderr.
    expect(out.stderr).not.toContain('(optional)')
    expect(`${out.stdout}\n--- exit ${String(out.code)}, stderr:\n${out.stderr}`).toContain(
      'Piped schema'
    )
    expect(out.stdout).toContain('tagged cli db')

    const row = page.locator('.snippets-section .row', { hasText: 'Piped schema' }).first()
    await expect(row).toBeVisible({ timeout: 15000 })
    await row.click()
    const view = page.getByRole('region', { name: 'Snippet', exact: true })
    await expect(view).toContainText('create table t (id int);')
    await expect(view).toContainText('select 1;')
  } finally {
    await app.close()
    rmSync(profileDir, { recursive: true, force: true })
  }
})

// A relative path resolves against the shell's cwd: `cd ~/work && diffbro compare a.json` once read `/a.json`.
test('`diffbro compare` resolves relative paths against the shell, not the app', async () => {
  const profileDir = freshProfileDir()
  const work = mkdtempSync(join(tmpdir(), 'diffbro-rel-'))
  writeFileSync(join(work, 'left.json'), '{"a":1}')
  writeFileSync(join(work, 'right.json'), '{"a":2}')
  const app = await launchApp(profileDir)
  try {
    const page = await firstReadyPage(app)
    await runCli(profileDir, ['compare', 'left.json', 'right.json'], work)
    await expect(paneLabel(page, 'left')).toContainText('left.json', {
      timeout: 15000
    })
    await expect(paneLabel(page, 'right')).toContainText('right.json')
    await expect(page.locator('.monaco-diff-editor')).toBeVisible({ timeout: 15000 })
  } finally {
    await app.close()
    rmSync(profileDir, { recursive: true, force: true })
    rmSync(work, { recursive: true, force: true })
  }
})
