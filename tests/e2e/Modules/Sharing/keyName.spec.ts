import type { Page } from '@playwright/test'
import { generateKeyPairSync } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { KEY_FORMAT } from '../../../../src/Modules/Sharing/Domain/PublicKey/keyFormat.ts'
import { encodePublicKey } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/encodePublicKey.ts'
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
  await page.locator('.keys-panel').getByRole('button', { name: 'Share my key' }).click()
  const dialog = page.getByRole('dialog', { name: 'Share my public key' })
  const name = dialog.getByPlaceholder('e.g. Alice — laptop')
  await expect(name).toBeFocused()

  const actions = ['Export…', 'Copy', 'Email'].map((label) =>
    dialog.getByRole('button', { name: label, exact: true })
  )
  await expect(dialog.locator('.dialog-note')).toHaveCount(0)
  await name.fill('x')
  await name.fill('')
  for (const action of actions) await expect(action).toBeDisabled()
  await expect(dialog.getByText('Add a name first')).toBeVisible()

  await name.fill('x'.repeat(41))
  await expect(name).toHaveValue('x'.repeat(41))
  await expect(dialog.getByText('Keep the name to 40 characters or fewer')).toBeVisible()
  for (const action of actions) await expect(action).toBeDisabled()

  await name.fill('Ana laptop')
  await expect(dialog.getByText('10 / 40')).toBeVisible()
  for (const action of actions) await expect(action).toBeEnabled()
})

test('a second key with a name already in use is offered a distinct one', async ({ app, page }) => {
  await openKeys(page)
  const paste = page.getByRole('button', { name: 'Add their key from clipboard' })
  const confirmDialog = page.getByRole('dialog', { name: 'Add Trusted Key' })
  const add = async (): Promise<void> => {
    const text = encodePublicKey({ ...realKey(), format: KEY_FORMAT, label: 'Alex' })
    await app.evaluate(({ clipboard }, copied) => {
      clipboard.writeText(copied)
    }, text)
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
