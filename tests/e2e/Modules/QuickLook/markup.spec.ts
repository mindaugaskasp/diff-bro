import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { expect, skipUnlessWindowsMayShow, test } from '../../Support/fixtures.ts'

skipUnlessWindowsMayShow('summons Quick Look')

// Jira and Markdown get the same formatting row in the launcher's compose panel as in the main editor.

async function summon(app: ElectronApplication, page: Page): Promise<Page> {
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  await expect(launcher.locator('.ql-input')).toBeVisible()
  return launcher
}

const compose = async (app: ElectronApplication, page: Page): Promise<Page> => {
  const launcher = await summon(app, page)
  await launcher.locator('.ql-add').click()
  await expect(launcher.locator('.ql-compose')).toBeVisible()
  return launcher
}

const toolbar = (launcher: Page): Locator => launcher.locator('.ql-compose .format-toolbar')

const selectRange = (body: Locator, start: number, end: number): Promise<void> =>
  body.evaluate(
    (field, range) => {
      if (!(field instanceof HTMLTextAreaElement))
        throw new Error('the compose body is no textarea')
      field.setSelectionRange(range.start, range.end)
    },
    { start, end }
  )

test('choosing Markdown brings up its formatting row, and the buttons work', async ({
  app,
  page
}) => {
  const launcher = await compose(app, page)
  // The toolbar is a property of the language: plaintext has no markup, so no row.
  await expect(toolbar(launcher)).toHaveCount(0)

  await launcher.locator('.ql-compose-lang').selectOption('markdown')
  await expect(toolbar(launcher)).toBeVisible()

  await launcher.locator('.ql-compose-text').fill('release notes')
  await selectRange(launcher.locator('.ql-compose-text'), 0, 7)
  await toolbar(launcher).getByRole('button', { name: /Bold/ }).click()
  await expect(launcher.locator('.ql-compose-text')).toHaveValue('**release** notes')

  // The caret stays inside what was wrapped, so typing continues there.
  const selection = await launcher.locator('.ql-compose-text').evaluate((field) => {
    if (!(field instanceof HTMLTextAreaElement)) throw new Error('the compose body is no textarea')
    return [field.selectionStart, field.selectionEnd]
  })
  expect(selection).toEqual([2, 9])
})

test('choosing Jira brings up ITS row, with its own syntax', async ({ app, page }) => {
  const launcher = await compose(app, page)
  await launcher.locator('.ql-compose-lang').selectOption('jira')
  await expect(toolbar(launcher)).toBeVisible()

  await launcher.locator('.ql-compose-text').fill('deploy notes')
  await selectRange(launcher.locator('.ql-compose-text'), 0, 6)
  await toolbar(launcher).getByRole('button', { name: /Bold/ }).click()
  // Jira's bold is a single asterisk, Markdown's is two.
  await expect(launcher.locator('.ql-compose-text')).toHaveValue('*deploy* notes')
})

// On Auto, the language the body resolves to decides.
test('a detected Markdown body gets the row on Auto', async ({ app, page }) => {
  const launcher = await compose(app, page)
  await launcher.locator('.ql-compose-text').fill('# Heading\n\n- one\n- two\n\n**bold** text\n')
  await expect(toolbar(launcher)).toBeVisible()
  await expect(launcher.locator('.ql-compose-lang')).toHaveValue('auto')
})

test('the row goes away again when the language stops having markup', async ({ app, page }) => {
  const launcher = await compose(app, page)
  await launcher.locator('.ql-compose-lang').selectOption('markdown')
  await expect(toolbar(launcher)).toBeVisible()

  await launcher.locator('.ql-compose-lang').selectOption('sql')
  await expect(toolbar(launcher)).toHaveCount(0)
})

// Markup is written to be read rendered, so that form sits beside the raw text and follows it.
const preview = (launcher: Page): Locator => launcher.locator('.ql-compose-preview')

test('the rendered form appears beside the syntax, and follows the typing', async ({
  app,
  page
}) => {
  const launcher = await compose(app, page)
  await expect(preview(launcher)).toHaveCount(0)

  await launcher.locator('.ql-compose-lang').selectOption('markdown')
  await expect(preview(launcher)).toBeVisible()

  await launcher.locator('.ql-compose-text').fill('# Release notes\n\n- **one**\n- two\n')
  await expect(preview(launcher).locator('h1')).toHaveText('Release notes')
  await expect(preview(launcher).locator('li')).toHaveCount(2)
  await expect(preview(launcher).locator('strong')).toHaveText('one')

  await launcher.locator('.ql-compose-text').fill('# Release notes\n\n- **one**\n- two\n- three\n')
  await expect(preview(launcher).locator('li')).toHaveCount(3)
  await expect(launcher.locator('.ql-compose-text')).toHaveValue(/three/)
})

test('Jira renders its own markup, and plaintext renders nothing', async ({ app, page }) => {
  const launcher = await compose(app, page)
  await launcher.locator('.ql-compose-lang').selectOption('jira')
  await launcher.locator('.ql-compose-text').fill('h1. Deploy steps\n\n* first\n* second\n')
  await expect(preview(launcher).locator('h1')).toHaveText('Deploy steps')
  await expect(preview(launcher).locator('li')).toHaveCount(2)

  await launcher.locator('.ql-compose-lang').selectOption('sql')
  await expect(preview(launcher)).toHaveCount(0)
})

test('strikethrough, tasks, nesting and a table all reach the preview', async ({ app, page }) => {
  test.setTimeout(120_000)
  const launcher = await compose(app, page)
  await launcher.locator('.ql-compose-lang').selectOption('markdown')
  const body = launcher.locator('.ql-compose-text')

  await body.fill('gone tomorrow')
  await selectRange(body, 0, 4)
  await toolbar(launcher)
    .getByRole('button', { name: /Strikethrough/ })
    .click()
  await expect(body).toHaveValue('~~gone~~ tomorrow')
  await expect(preview(launcher).locator('s')).toHaveText('gone')

  await body.fill('ship it')
  await selectRange(body, 0, 7)
  await toolbar(launcher)
    .getByRole('button', { name: /Task list/ })
    .click()
  await expect(body).toHaveValue('- [ ] ship it')
  await expect(preview(launcher).locator('input[type=checkbox]')).not.toBeChecked()

  await toolbar(launcher)
    .getByRole('button', { name: /^Indent/ })
    .click()
  await expect(body).toHaveValue('  - [ ] ship it')
  await toolbar(launcher)
    .getByRole('button', { name: /^Outdent/ })
    .click()
  await expect(body).toHaveValue('- [ ] ship it')

  await body.fill('')
  await toolbar(launcher).getByRole('button', { name: /Table/ }).click()
  await expect(preview(launcher).locator('th')).toHaveCount(2)
  await expect(preview(launcher).locator('tbody tr')).toHaveCount(1)
  // The first heading is selected, so it is typed over rather than deleted.
  await launcher.keyboard.type('Env')
  await expect(preview(launcher).locator('th').first()).toHaveText('Env')
})

test('Jira gets nesting and its own table syntax', async ({ app, page }) => {
  test.setTimeout(120_000)
  const launcher = await compose(app, page)
  await launcher.locator('.ql-compose-lang').selectOption('jira')
  const body = launcher.locator('.ql-compose-text')

  await body.fill('* one')
  await selectRange(body, 0, 5)
  await toolbar(launcher)
    .getByRole('button', { name: /^Indent/ })
    .click()
  await expect(body).toHaveValue('** one')

  await body.fill('')
  await toolbar(launcher).getByRole('button', { name: /Table/ }).click()
  await expect(body).toHaveValue('||Column||Column||\n| | |\n')
  await expect(preview(launcher).locator('th')).toHaveCount(2)
})
