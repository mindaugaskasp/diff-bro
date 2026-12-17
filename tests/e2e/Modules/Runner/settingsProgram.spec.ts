import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  PYTHON,
  test
} from '../../Support/fixtures.ts'
import {
  expectProgram,
  failOpenDialog,
  fakeProgram,
  languageRow as row,
  messageBoxes,
  openLanguages,
  programField,
  recordMessageBoxes,
  rememberProgram
} from '../../Support/runnerPrograms.ts'

test.skip(process.platform === 'win32', 'the fake interpreters are shell scripts')

type FakeProgram = ReturnType<typeof fakeProgram>

interface Session {
  readonly app: ElectronApplication
  readonly page: Page
  readonly dir: string
}

async function launchRemembering(languages: unknown): Promise<Session> {
  const dir = freshProfileDir()
  rememberProgram(dir, languages)
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)
  return { app, page, dir }
}

async function firstConfirmDetail(app: ElectronApplication): Promise<unknown> {
  const asked = await messageBoxes(app)
  const listed: readonly unknown[] = Array.isArray(asked) ? asked : []
  const [confirm] = listed
  return typeof confirm === 'object' && confirm !== null
    ? Reflect.get(confirm, 'detail')
    : undefined
}

async function textOf(locator: Locator): Promise<string> {
  const text = await locator.textContent()
  if (text === null) throw new Error('the element has no text')
  return text
}

async function typePath(page: Page, path: string): Promise<Locator> {
  const dialog = await openLanguages(page)
  const php = row(dialog, 'PHP')
  await programField(php).fill(path)
  await programField(php).press('Enter')
  return php
}

test.describe('a language turned off', () => {
  let program: FakeProgram
  let session: Session
  test.beforeEach(async () => {
    program = fakeProgram('PHP 8.3.6 (cli)')
    session = await launchRemembering({
      php: { enabled: false, path: program.file, version: '8.3.6' }
    })
  })
  test.afterEach(async () => {
    await session.app.close()
    rmSync(session.dir, { recursive: true, force: true })
    rmSync(program.dir, { recursive: true, force: true })
  })

  test('is its switch and name, whatever program it remembers', async () => {
    const dialog = await openLanguages(session.page)
    const php = row(dialog, 'PHP')
    await expect(php.getByRole('checkbox')).not.toBeChecked()
    await expect(php).toHaveClass(/is-off/)
    await expect(programField(php)).toHaveCount(0)
    await expect(php.getByRole('button', { name: 'Browse…' })).toHaveCount(0)
    await expect(php.getByRole('spinbutton')).toHaveCount(0)
  })

  test('turns back on with that program, without asking for it again', async () => {
    await recordMessageBoxes(session.app, 1)
    await failOpenDialog(session.app)
    const dialog = await openLanguages(session.page)
    await row(dialog, 'PHP').getByRole('checkbox').check()
    await expect(row(dialog, 'PHP').getByRole('checkbox')).toBeChecked()
    await expect(row(dialog, 'PHP')).not.toHaveClass(/is-off/)
    await expectProgram(row(dialog, 'PHP'), program.file, '8.3.6')
    expect(await messageBoxes(session.app)).toHaveLength(1)
  })
})

test.describe('a typed path', () => {
  let program: FakeProgram
  let current: FakeProgram
  let session: Session
  test.beforeEach(async () => {
    program = fakeProgram('PHP 8.3.6 (cli)')
    current = fakeProgram('PHP 8.2.0 (cli)')
    session = await launchRemembering({
      php: { enabled: true, path: current.file, version: '8.2.0' }
    })
  })
  test.afterEach(async () => {
    await session.app.close()
    for (const dir of [session.dir, program.dir, current.dir])
      rmSync(dir, { recursive: true, force: true })
  })

  test('is confirmed in main, showing the path, then adopted', async () => {
    await recordMessageBoxes(session.app, 1)
    const php = await typePath(session.page, program.file)
    await expectProgram(php, program.file, '8.3.6')
    expect(await firstConfirmDetail(session.app)).toContain(program.file)
    await expect(php.getByRole('checkbox')).toBeChecked()
  })

  test('runs nothing when the confirm is cancelled', async () => {
    const { app, page } = session
    await recordMessageBoxes(app, 0)
    const php = await typePath(page, program.file)
    await expect.poll(() => messageBoxes(app)).toHaveLength(1)
    await expect(php.locator('.lang-version')).toHaveCount(0)
    await page.reload()
    await expectProgram(row(await openLanguages(page), 'PHP'), current.file, '8.2.0')
    expect(program.hasRun()).toBe(false)
  })

  test('must be a full path, and is refused before any confirm', async () => {
    await recordMessageBoxes(session.app, 1)
    const php = await typePath(session.page, 'php')
    await expect(php.getByText('Type the full path to the program.')).toBeVisible()
    expect(await messageBoxes(session.app)).toHaveLength(0)
  })

  test('must be a program', async () => {
    await recordMessageBoxes(session.app, 1)
    const php = await typePath(session.page, join(program.dir, 'missing'))
    await expect(php.getByText("There's no program Diff Bro can run at that path.")).toBeVisible()
    expect(await messageBoxes(session.app)).toHaveLength(0)
  })

  test('must answer as the language', async () => {
    const python = fakeProgram('Python 3.12.1')
    try {
      await recordMessageBoxes(session.app, 1)
      const php = await typePath(session.page, python.file)
      await expect(php.getByText("That program isn't PHP.")).toBeVisible()
      await expect(php.locator('.lang-version')).toHaveCount(0)
    } finally {
      rmSync(python.dir, { recursive: true, force: true })
    }
  })
})

test.describe('detection', () => {
  test.skip(PYTHON === null, 'needs python3 on the machine')

  test('replaces a remembered program that is gone, and says so', async () => {
    const gone = '/nonexistent/python3'
    const { app, page, dir } = await launchRemembering({
      python: { enabled: false, path: gone, version: '3.10.0' }
    })
    try {
      await recordMessageBoxes(app, 1)
      await failOpenDialog(app)
      const dialog = await openLanguages(page)
      const python = row(dialog, 'Python')
      await python.getByRole('checkbox').check()
      await expect(python.getByRole('checkbox')).toBeChecked()
      await expect(python.getByRole('status')).toHaveText(
        'The program you had picked is gone, so Diff Bro found this one.'
      )
      await expect(programField(python)).not.toHaveValue(gone)
      await expect(programField(python)).toHaveValue(/python3$/)
    } finally {
      await app.close()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('lists what it found to switch between, and can look again', async ({ app, page }) => {
    await recordMessageBoxes(app, 1)
    await failOpenDialog(app)
    const dialog = await openLanguages(page)
    const python = row(dialog, 'Python')
    await python.getByRole('checkbox').check()
    await expect(python.getByRole('checkbox')).toBeChecked()
    await python.getByRole('button', { name: 'Found on this computer' }).click()
    const menu = python.getByRole('menu', { name: 'Found on this computer' })
    const found = menu.getByRole('menuitemradio')
    await expect(found.first().locator('.version')).toHaveText(/^3\.\d+\.\d+$/)
    const current = menu.getByRole('menuitemradio', { checked: true })
    await expect(current).toHaveCount(1)
    await expect(programField(python)).toHaveValue(await textOf(current.locator('.path')))
    await menu.getByRole('menuitem', { name: 'Find again' }).click()
    await expect(found).not.toHaveCount(0)
    await expect(python.getByRole('alert')).toHaveCount(0)
    await found.first().click()
    await expect(menu).toHaveCount(0)
    await expect(programField(python)).toHaveValue(/python3$/)
  })
})
