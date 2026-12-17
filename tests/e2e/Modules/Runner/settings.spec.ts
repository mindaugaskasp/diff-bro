import type { ElectronApplication, Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openSettingsPage,
  PYTHON,
  stubMessageBox,
  stubOpenDialog,
  test
} from '../../Support/fixtures.ts'
import {
  expectProgram,
  failOpenDialog,
  fakeProgram,
  languageRow as row,
  openLanguages,
  programField,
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
  return { app, page: await firstReadyPage(app), dir }
}

test('Languages and Claude are their own pages under Integrations', async ({ page }) => {
  let dialog = await openLanguages(page)
  await expect(dialog.getByRole('heading', { name: 'Languages', exact: true })).toBeVisible()
  await expect(dialog.getByRole('heading', { name: 'Claude', exact: true })).toHaveCount(0)
  dialog = await openSettingsPage(page, 'Claude')
  await expect(dialog.getByRole('heading', { name: 'Claude', exact: true })).toBeVisible()
  await expect(dialog.getByRole('heading', { name: 'Languages', exact: true })).toHaveCount(0)
  await expect(dialog.getByText('Claude connection', { exact: true })).toHaveCount(0)
  await expect(dialog.getByText(/Let a Claude app/)).toHaveCount(0)
  await expect(
    dialog.getByRole('checkbox', { name: 'Let Claude apps on this computer use Diff Bro' })
  ).toBeVisible()
})

test('every language starts off, as its switch and name', async ({ page }) => {
  const dialog = await openLanguages(page)
  for (const name of ['Python', 'curl', 'PHP']) {
    const language = row(dialog, name)
    await expect(language.getByRole('checkbox')).not.toBeChecked()
    await expect(language.locator('.lang-field, .lang-browse, .lang-limit')).toHaveCount(0)
    await expect(language.locator('input:not([type="checkbox"]), button')).toHaveCount(0)
    await expect(language).not.toContainText('Off')
  }
})

test('enabling asks in main, then finds the program itself', async ({ app, page }) => {
  test.skip(PYTHON === null, 'needs python3 on the machine')
  await stubMessageBox(app, 1)
  await failOpenDialog(app)
  const dialog = await openLanguages(page)
  await row(dialog, 'Python').getByRole('checkbox').check()
  await expect(row(dialog, 'Python').getByRole('checkbox')).toBeChecked()
  await expect(programField(row(dialog, 'Python'))).toHaveValue(/python3$/)
  await expect(row(dialog, 'Python').locator('.lang-version')).toHaveText(/^3\.\d+\.\d+$/)
  await expect(row(dialog, 'Python').getByRole('button', { name: 'Browse…' })).toBeVisible()
  await expect(row(dialog, 'Python').getByRole('spinbutton')).toHaveValue('2')
})

test.describe('a language that is on', () => {
  let current: FakeProgram
  let session: Session
  test.beforeEach(async () => {
    current = fakeProgram('PHP 8.2.0 (cli)')
    session = await launchRemembering({
      php: { enabled: true, path: current.file, version: '8.2.0' }
    })
  })
  test.afterEach(async () => {
    await session.app.close()
    rmSync(session.dir, { recursive: true, force: true })
    rmSync(current.dir, { recursive: true, force: true })
  })

  test('Browse… takes the program you pick in main', async () => {
    const program = fakeProgram('PHP 8.3.6 (cli)')
    try {
      await stubOpenDialog(session.app, program.file)
      const dialog = await openLanguages(session.page)
      await expectProgram(row(dialog, 'PHP'), current.file, '8.2.0')
      await row(dialog, 'PHP').getByRole('button', { name: 'Browse…' }).click()
      await expectProgram(row(dialog, 'PHP'), program.file, '8.3.6')
      await expect(row(dialog, 'PHP').getByRole('checkbox')).toBeChecked()
    } finally {
      rmSync(program.dir, { recursive: true, force: true })
    }
  })

  test('a program that is not that language is turned away, and says so', async () => {
    const program = fakeProgram('Python 3.12.1')
    try {
      await stubOpenDialog(session.app, program.file)
      const dialog = await openLanguages(session.page)
      await row(dialog, 'PHP').getByRole('button', { name: 'Browse…' }).click()
      await expect(dialog.getByText("That program isn't PHP.")).toBeVisible()
      await expectProgram(row(dialog, 'PHP'), current.file, '8.2.0')
    } finally {
      rmSync(program.dir, { recursive: true, force: true })
    }
  })
})

test('cancelling leaves the language off, and the box unticked', async ({ app, page }) => {
  await stubMessageBox(app, 0)
  const dialog = await openLanguages(page)
  await row(dialog, 'Python').getByRole('checkbox').click()
  await expect(row(dialog, 'Python').getByRole('checkbox')).not.toBeChecked()
  await expect(programField(row(dialog, 'Python'))).toHaveCount(0)
})

test('the renderer cannot enable a language through the stores', async ({ page }) => {
  // storeSave is a legacy window.api method the bridge's type does not name.
  const saved = await page.evaluate((): unknown => {
    const save: unknown = Reflect.get(window.api, 'storeSave')
    if (typeof save !== 'function') throw new Error('window.api has no storeSave')
    const contents = JSON.stringify({ languages: { php: { enabled: true } } })
    const answer: unknown = Reflect.apply(save, window.api, ['runners', contents])
    return answer
  })
  const error: unknown =
    typeof saved === 'object' && saved !== null ? Reflect.get(saved, 'error') : undefined
  expect(error).toBe('bad-request')
})

test('a language stays on across a relaunch, and keeps its program when turned off', async () => {
  const program = fakeProgram('Python 3.12.1')
  const session = await launchRemembering({
    python: { enabled: false, path: program.file, version: '3.12.1' }
  })
  const { dir } = session
  let { app, page } = session
  try {
    await stubMessageBox(app, 1)
    let dialog = await openLanguages(page)
    await row(dialog, 'Python').getByRole('checkbox').check()
    await expectProgram(row(dialog, 'Python'), program.file, '3.12.1')
    await app.close()

    app = await launchApp(dir)
    page = await firstReadyPage(app)
    await stubMessageBox(app, 1)
    await failOpenDialog(app)
    dialog = await openLanguages(page)
    await expect(row(dialog, 'Python').getByRole('checkbox')).toBeChecked()
    await row(dialog, 'Python').getByRole('checkbox').uncheck()
    await expect(row(dialog, 'Python')).toHaveClass(/is-off/)
    await expect(programField(row(dialog, 'Python'))).toHaveCount(0)
    await row(dialog, 'Python').getByRole('checkbox').check()
    await expectProgram(row(dialog, 'Python'), program.file, '3.12.1')
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
    rmSync(program.dir, { recursive: true, force: true })
  }
})
