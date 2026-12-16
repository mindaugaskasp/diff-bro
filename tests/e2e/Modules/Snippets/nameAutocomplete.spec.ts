import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { expect, openNewSnippet, skipUnlessWindowsMayShow, test } from '../../Support/fixtures.ts'

// Shell-completion: complete to the longest common prefix of every matching
// name, never to the part that tells two snippets apart.
const EXAMPLE = 'Example — Mermaid diagram'

async function summon(app: ElectronApplication, page: Page): Promise<Page> {
  skipUnlessWindowsMayShow('summons Quick Look')
  await expect(page.getByText(EXAMPLE, { exact: true })).toBeVisible()
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  await expect(launcher.locator('.ql-input')).toBeVisible()
  return launcher
}

// Two names sharing a head and differing after it.
async function seedDeployPair(launcher: Page): Promise<void> {
  for (const name of ['Deploy — prod', 'Deploy — staging']) {
    await launcher.keyboard.press('ControlOrMeta+n')
    await launcher.locator('.ql-compose-name').fill(name)
    await launcher.locator('.ql-compose-text').fill('echo ' + name)
    await launcher.keyboard.press('ControlOrMeta+s')
    await expect(launcher.locator('.ql-compose')).toBeHidden()
  }
}

test('completes to the shared head and no further', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await seedDeployPair(launcher)

  await launcher.keyboard.press('ControlOrMeta+n')
  await launcher.locator('.ql-compose-name').fill('Dep')

  await expect(launcher.locator('.name-ghost')).toHaveText('loy — ')
  // Not part of the value: that is what makes it a suggestion.
  await expect(launcher.locator('.ql-compose-name')).toHaveValue('Dep')
})

test('Tab accepts the ghost and the saved name is what was on screen', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await seedDeployPair(launcher)

  await launcher.keyboard.press('ControlOrMeta+n')
  await launcher.locator('.ql-compose-name').focus()
  await launcher.keyboard.type('Dep')
  await launcher.keyboard.press('Tab')
  await expect(launcher.locator('.ql-compose-name')).toHaveValue('Deploy — ')

  await launcher.keyboard.type('canary')
  await launcher.locator('.ql-compose-text').fill('echo canary')
  await launcher.keyboard.press('ControlOrMeta+s')

  await launcher.locator('.ql-input').fill('Deploy — canary')
  await expect(
    launcher.locator('.ql-res:not(.ql-res-create)', { hasText: 'Deploy — canary' })
  ).toHaveCount(1)
})

test('one match completes the whole name', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await seedDeployPair(launcher)

  await launcher.keyboard.press('ControlOrMeta+n')
  await launcher.locator('.ql-compose-name').fill('Deploy — s')
  await expect(launcher.locator('.name-ghost')).toHaveText('taging')
})

test('offers nothing for a name nothing matches', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await seedDeployPair(launcher)

  await launcher.keyboard.press('ControlOrMeta+n')
  await launcher.locator('.ql-compose-name').fill('zzz')
  await expect(launcher.locator('.name-ghost')).toHaveText('')
})

// The editor has its own name field; the template tags moved to the status bar.
test('the editor completes too', async ({ page }) => {
  await expect(page.getByText(EXAMPLE, { exact: true })).toBeVisible()
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })

  // Two seeded snippets are named `Example — …`, so it stops where they stop agreeing.
  await editor.getByPlaceholder('Snippet name…').fill('Exam')
  await expect(editor.locator('.name-ghost')).toHaveText('ple — ')

  await editor.getByPlaceholder('Snippet name…').fill('Example — M')
  await expect(editor.locator('.name-ghost')).toHaveText('ermaid diagram')
  await expect(editor.getByPlaceholder('Snippet name…')).toHaveValue('Example — M')
})

interface FieldGeometry {
  readonly inputBg: string
  readonly isSameFont: boolean
  readonly isSamePad: boolean
  readonly isRegistered: boolean
  readonly overlayText: string
}

// The ghost is drawn BEHIND the input, so an opaque input hides it while
// toHaveText still passes (shipped once): assert the geometry instead.
const fieldGeometry = (field: Locator): Promise<FieldGeometry> =>
  field.evaluate((host) => {
    const input = host.querySelector('input')
    const layer = host.querySelector('.ghost-layer')
    if (input === null || layer === null) throw new Error('the ghost field has no input or layer')
    const inputStyle = getComputedStyle(input)
    const layerStyle = getComputedStyle(layer)
    const inputRect = input.getBoundingClientRect()
    const layerRect = layer.getBoundingClientRect()
    return {
      inputBg: inputStyle.backgroundColor,
      isSameFont: inputStyle.fontSize === layerStyle.fontSize,
      isSamePad: inputStyle.padding === layerStyle.padding,
      isRegistered:
        Math.round(inputRect.x) === Math.round(layerRect.x) &&
        Math.round(inputRect.width) === Math.round(layerRect.width),
      // A stray newline between the spans renders as a space and shifts the ghost off the caret.
      overlayText: layer.textContent
    }
  })

test('the ghost is actually visible, on both surfaces', async ({ app, page }) => {
  await expect(page.getByText(EXAMPLE, { exact: true })).toBeVisible()
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill('Exam')

  const inEditor = await fieldGeometry(editor.locator('.ghost-field'))
  expect(inEditor.inputBg).toBe('rgba(0, 0, 0, 0)')
  expect(inEditor).toMatchObject({ isSameFont: true, isSamePad: true, isRegistered: true })
  expect(inEditor.overlayText).toBe('Example — ')
  await page.keyboard.press('Escape')

  const launcher = await summon(app, page)
  await launcher.keyboard.press('ControlOrMeta+n')
  await launcher.locator('.ql-compose-name').fill('Exam')

  const inLauncher = await fieldGeometry(launcher.locator('.ghost-field'))
  expect(inLauncher.inputBg).toBe('rgba(0, 0, 0, 0)')
  expect(inLauncher).toMatchObject({ isSameFont: true, isSamePad: true, isRegistered: true })
  expect(inLauncher.overlayText).toBe('Example — ')
})

// A read-only input still fires keydown, so the ghost must be empty at the source, not merely hidden.
test('a read-only name offers no completion', async ({ page }) => {
  await expect(page.getByText(EXAMPLE, { exact: true })).toBeVisible()
  await page.getByText(EXAMPLE, { exact: true }).click()
  const editor = page.getByRole('region', { name: /snippet/i }).first()
  await expect(editor.locator('.ghost-field.ro')).toBeVisible()
  await expect(editor.locator('.name-ghost')).toHaveText('')
})
