import type { Page } from '@playwright/test'
import { expect, openMenu, test } from '../../Support/fixtures.ts'

// Encrypt / Decrypt Text reaches main through channels that parse their request,
// and its dialog turns a refusal's code into a sentence.

// Written by the release the TypeScript conversion started from.
const RELEASE_BLOB =
  'eyJmb3JtYXQiOiJkaWZmYnJvLXRleHRjcnlwdC8xIiwiYWxnbyI6ImFlcy0yNTYtZ2NtIiwia2RmIjp7Ik4iOjEzMTA3MiwiciI6OCwicCI6MX0sInNhbHQiOiIvcTBNU0pxL3AzbUhweG1yUE5oR2ZBPT0iLCJpdiI6IlV0a0dyZHBVbUx2MVI2clIiLCJjaXBoZXJ0ZXh0IjoiTStGRDV3cGQyWHN3WU1HNk9HMDlQOHN3b0dNRWdZYVcwSnJtV1dGdGZ0SEZuQzgwMFZZPSIsInRhZyI6IlBsQkJWajRtVVFkNnhRNUsyVWpEYmc9PSJ9'

// AES-256-CBC, as openssl writes it.
const RAW = {
  key: '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
  iv: '0f0e0d0c0b0a09080706050403020100',
  ciphertext: '4e541edef5cd1d0d201d18f076c562b942f2a299e54afc5e5f00a4246f7035ee'
}

// Calls a window.api method with arguments its types would refuse.
const refusalOf = (...[page, call, given]: [Page, string, readonly unknown[]]): Promise<string> =>
  page.evaluate(
    async ([method, args]) => {
      const answer: unknown = Reflect.get(window.api, method)
      if (typeof answer !== 'function') throw new TypeError(`window.api has no ${method}`)
      const pending: unknown = Reflect.apply(answer, window.api, [...args])
      return Promise.resolve(pending).then(
        () => 'answered',
        (fault: unknown) => (fault instanceof Error ? fault.message : String(fault))
      )
    },
    [call, given] as const
  )

test('a request of the wrong shape is refused before any crypto runs', async ({ page }) => {
  expect(await refusalOf(page, 'encryptText', ['secret', ''])).toMatch(/bad-request/)
  expect(await refusalOf(page, 'encryptText', [42, 'passphrase'])).toMatch(/bad-request/)
  expect(await refusalOf(page, 'encryptText', ['secret', 'pw', 'aes-256-cbc'])).toMatch(
    /bad-request/
  )
  expect(await refusalOf(page, 'decryptText', [42, 'passphrase'])).toMatch(/bad-request/)
  expect(await refusalOf(page, 'decryptTextRaw', [{ key: RAW.key }])).toMatch(/bad-request/)
})

test('a refusal comes back as a code, never as a reason', async ({ page }) => {
  const open = (blob: string, passphrase: string): Promise<unknown> =>
    page.evaluate(([sealed, secret]) => window.api.decryptText(sealed, secret), [
      blob,
      passphrase
    ] as const)
  expect(await open('not a blob', 'passphrase')).toEqual({ ok: false, error: 'invalid-blob' })
  expect(await open(RELEASE_BLOB, 'wrong horse')).toEqual({ ok: false, error: 'wrong-passphrase' })
  expect(
    await page.evaluate((raw) => window.api.decryptTextRaw({ ...raw, key: 'abcd' }), RAW)
  ).toEqual({ ok: false, error: 'bad-key' })
})

test('text sealed under a passphrase opens again, and a release blob still does', async ({
  page
}) => {
  const sealed = await page.evaluate(() =>
    window.api.encryptText('attack at dawn', 'correct horse')
  )
  expect(
    await page.evaluate((blob) => window.api.decryptText(blob, 'correct horse'), sealed)
  ).toEqual({ ok: true, plaintext: 'attack at dawn' })
  expect(
    await page.evaluate(
      (blob) => window.api.decryptText(blob, 'correct horse battery staple'),
      RELEASE_BLOB
    )
  ).toEqual({ ok: true, plaintext: 'The quick brown fox — 日本語 🎉' })
  expect(await page.evaluate((raw) => window.api.decryptTextRaw(raw), RAW)).toEqual({
    ok: true,
    plaintext: 'attack at dawn — ok'
  })
})

test('the dialog seals and opens, and says a refusal in words', async ({ page }) => {
  await openMenu(page, 'Tools', 'Secure', 'Encrypt / Decrypt')
  const dialog = page.getByRole('dialog', { name: 'Encrypt / decrypt text' })
  await expect(dialog).toBeVisible()
  const input = dialog.getByLabel('Input')
  const output = dialog.getByLabel('Output')

  await input.fill('not a blob')
  await dialog.getByLabel('Passphrase', { exact: true }).fill('correct horse battery')
  await dialog.getByRole('button', { name: 'Decrypt', exact: true }).click()
  await dialog.getByRole('button', { name: 'Decrypt →' }).click()
  await expect(dialog.locator('.error')).toHaveText('Not a valid encrypted blob.')

  await input.fill('attack at dawn')
  await dialog.getByRole('button', { name: 'Encrypt', exact: true }).click()
  await dialog.getByRole('button', { name: 'Encrypt →' }).click()
  await expect(output).toHaveValue(/^[A-Za-z0-9+/]+=*$/)
  await expect(dialog.locator('.error')).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Use output as input' }).click()
  await dialog.getByLabel('Passphrase', { exact: true }).fill('another passphrase')
  await dialog.getByRole('button', { name: 'Decrypt', exact: true }).click()
  await dialog.getByRole('button', { name: 'Decrypt →' }).click()
  await expect(dialog.locator('.error')).toHaveText('Wrong passphrase, or the data is corrupted.')

  await dialog.getByLabel('Passphrase', { exact: true }).fill('correct horse battery')
  await dialog.getByRole('button', { name: 'Decrypt →' }).click()
  await expect(output).toHaveValue('attack at dawn')
})
