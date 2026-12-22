import type { Locator, Page } from '@playwright/test'
import { generateKeyPairSync } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { KEY_FORMAT } from '../../../../src/Modules/Sharing/Domain/PublicKey/keyFormat.ts'
import { encodePublicKey } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/encodePublicKey.ts'
import { clipboardText } from '../../Support/clipboard.ts'
import { expect, showPanel, test } from '../../Support/fixtures.ts'

const realKey = (): { sign: string; box: string } => ({
  sign: generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  box: generateKeyPairSync('x25519').publicKey.export({ type: 'spki', format: 'pem' }).toString()
})

const openKeys = (page: Page): Promise<void> => showPanel(page, 'keys')

test('sharing my key needs a name of at most 40 characters, typed straight away', async ({
  page
}) => {
  await openKeys(page)
  await page.locator('.keys-panel').getByRole('button', { name: 'Share my public key…' }).click()
  const dialog = page.getByRole('dialog', { name: 'Share my public key' })
  const name = dialog.getByPlaceholder('e.g. Alice — laptop')
  await expect(name).toBeFocused()

  const actions = ['Export…', 'Copy', 'Email'].map((label) =>
    dialog.getByRole('button', { name: label, exact: true })
  )
  await expect(dialog.locator('.dialog-note')).toHaveCount(0)
  for (const action of actions) await expect(action).toBeEnabled()
  await name.fill('x')
  await name.fill('')
  for (const action of actions) await expect(action).toBeEnabled()
  await expect(dialog.getByText('Add a name first')).toBeVisible()

  await name.fill('x'.repeat(41))
  await expect(name).toHaveValue('x'.repeat(41))
  await expect(dialog.getByText('Keep the name to 40 characters or fewer')).toBeVisible()
  await dialog.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.key-name-hint .problem.invalid')).toBeVisible()

  await name.fill('Ana laptop')
  await expect(dialog.getByText('10 / 40')).toBeVisible()
  for (const action of actions) await expect(action).toBeEnabled()
})

const tokenColour = (page: Page, token: string): Promise<string> =>
  page.evaluate((name) => {
    const probe = document.createElement('span')
    probe.style.color = `var(${name})`
    document.body.append(probe)
    const colour = getComputedStyle(probe).color
    probe.remove()
    return colour
  }, token)

const boxesOf = (dialog: Locator): Promise<number[][]> =>
  dialog.evaluate((panel) =>
    [panel, ...panel.querySelectorAll('input[type="text"], .key-name-hint, .dialog-actions')].map(
      (part) => {
        const { x, y, width, height } = part.getBoundingClientRect()
        return [x, y, width, height]
      }
    )
  )

test('Copy pressed with no name says so in red, copies nothing and moves nothing', async ({
  app,
  page
}) => {
  await app.evaluate(({ clipboard }) => clipboard.writeText('untouched'))
  await openKeys(page)
  await page.locator('.keys-panel').getByRole('button', { name: 'Share my public key…' }).click()
  const dialog = page.getByRole('dialog', { name: 'Share my public key' })
  const name = dialog.getByPlaceholder('e.g. Alice — laptop')
  await expect(name).toHaveValue('')
  await expect(dialog.getByText('Add a name first')).toHaveCount(0)
  const order = await dialog.locator('.dialog-actions .btn').allTextContents()
  expect(order.map((label) => label.trim())).toEqual(['Cancel', 'Email', 'Copy', 'Export…'])
  await expect(dialog.locator('.dialog-actions .btn').last()).toHaveClass(/btn-primary/)
  await dialog.evaluate((panel) =>
    Promise.all(panel.getAnimations().map((running) => running.finished))
  )
  const before = await boxesOf(dialog)

  const copy = dialog.getByRole('button', { name: 'Copy', exact: true })
  await copy.click()
  const said = dialog.getByText('Add a name first')
  await expect(said).toBeVisible()
  await expect(name).toBeFocused()
  expect(await said.evaluate((line) => getComputedStyle(line).color)).toBe(
    await tokenColour(page, '--danger-ink')
  )
  expect(await name.evaluate((field) => getComputedStyle(field).borderTopColor)).toBe(
    await tokenColour(page, '--danger-border')
  )
  expect(await boxesOf(dialog)).toEqual(before)
  expect(await clipboardText(app)).toBe('untouched')

  await name.pressSequentially('A')
  await expect(dialog.locator('.key-name-hint .problem')).toHaveCount(0)
  expect(await name.evaluate((field) => getComputedStyle(field).borderTopColor)).not.toBe(
    await tokenColour(page, '--danger-border')
  )
  expect(await boxesOf(dialog)).toEqual(before)
  await copy.click()
  await expect(dialog).toBeHidden()
  await expect.poll(() => clipboardText(app)).not.toBe('untouched')
})

test('a second key with a name already in use is offered a distinct one', async ({ app, page }) => {
  await openKeys(page)
  const paste = page.getByRole('button', { name: 'Add trusted key from clipboard' })
  const confirmDialog = page.getByRole('dialog', { name: 'Add Trusted Key' })
  const add = async (): Promise<void> => {
    const text = encodePublicKey({ ...realKey(), format: KEY_FORMAT, label: 'Alex' })
    await app.evaluate(({ clipboard }, copied) => clipboard.writeText(copied), text)
    await paste.click()
    await expect(confirmDialog).toBeVisible()
  }

  await add()
  await confirmDialog.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(confirmDialog).toBeHidden()

  await add()
  const field = confirmDialog.getByPlaceholder('e.g. Alice — laptop')
  await expect(field).toHaveValue('Alex (2)')
  await expect(confirmDialog.getByText(/You already have a key named “Alex”/)).toBeVisible()
  await field.fill('alex')
  await expect(confirmDialog.getByRole('button', { name: 'Add', exact: true })).toBeDisabled()
})

test('a key name stored before the 40-character cap reopens the naming dialog', async ({
  app,
  page
}) => {
  await page.evaluate(() => window.api.ownFingerprint({}))
  const profile = await app.evaluate(({ app: electron }) => electron.getPath('userData'))
  const pubPath = join(profile, 'identity.pub')
  const pub: unknown = JSON.parse(readFileSync(pubPath, 'utf8'))
  if (typeof pub !== 'object' || pub === null) throw new Error('identity.pub is not an object')
  writeFileSync(pubPath, JSON.stringify({ ...pub, label: 'x'.repeat(45) }))

  await openKeys(page)
  const dialog = page.getByRole('dialog', { name: 'Share my public key' })
  for (const action of ['Email', 'Copy', 'Export…']) {
    await page.locator('.keys-panel').getByRole('button', { name: action, exact: true }).click()
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('Keep the name to 40 characters or fewer')).toBeVisible()
    await expect(page.getByText('Something went wrong')).toHaveCount(0)
    await dialog.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(dialog).toBeHidden()
  }
})
