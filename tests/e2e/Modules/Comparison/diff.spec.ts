import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, openSide, test } from '../../Support/fixtures.ts'
import { afterTwoFrames } from '../../Support/frames.ts'

// jsdom has no layout, so the diff editor and its onDidUpdateDiff stats are only
// exercised here.
test('paste-compare diffs two texts and reports the change stats', async ({ page }) => {
  await expect(page.getByText('What are you comparing?')).toBeVisible()

  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('alpha\ngamma')
  await page.getByPlaceholder('Paste or type the changed text').fill('alpha\nZEBRA\ngamma')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()

  await expect(page.getByText('What are you comparing?')).toBeHidden()

  // The stats render only once Monaco has finished a diff pass.
  await expect(page.locator('.status-band .add')).toHaveText('1 added')
  await expect(page.locator('.status-band .del')).toContainText('0 removed')

  // The token exists only on the changed side, so Monaco painted the right model.
  await expect(page.getByText('ZEBRA').first()).toBeVisible()
})

// A file moving under the comparison is reported by a label that holds, not the 5 s toast.
test('a change on disk raises a dismissible label', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-watch-'))
  const left = join(dir, 'alpha.txt')
  const right = join(dir, 'beta.txt')
  writeFileSync(left, 'one\ntwo\n')
  writeFileSync(right, 'one\nTWO\n')

  await openSide(app, page, 'left', left)
  await openSide(app, page, 'right', right)
  await expect(page.locator('.diff-container')).toBeVisible()
  await expect(page.locator('.disk-notice')).toHaveCount(0)

  writeFileSync(right, 'one\nTHREE\nfour\n')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))

  const label = page.locator('.disk-notice')
  await expect(label).toBeVisible()
  await expect(label).toContainText('beta.txt')
  await expect(label).toContainText('changed on disk')

  await page.waitForTimeout(6000)
  await expect(label).toBeVisible()

  await label.getByRole('button', { name: /Dismiss/ }).click()
  await expect(label).toHaveCount(0)

  rmSync(dir, { recursive: true, force: true })
})

// Monaco's diff worker rejects "no diff result available" when its models are
// swapped under it; unhandled, that raised the report dialog's scrim over the app.
test('a diff worker losing a race with a model swap raises no dialog', async ({ page }) => {
  await page.evaluate(() => {
    // Added after the app's own listener, so it runs once the app has judged the rejection.
    window.addEventListener('unhandledrejection', () => {
      document.documentElement.dataset['e2eRejectionSeen'] = 'yes'
    })
    // The shape the handler actually sees, not a synthetic call into the store.
    void Promise.reject(new Error('no diff result available'))
  })
  await expect(page.locator('html')).toHaveAttribute('data-e2e-rejection-seen', 'yes')
  await afterTwoFrames(page)

  await expect(page.locator('.dialog-backdrop')).toHaveCount(0)
  await expect(page.locator('.err-msg')).toHaveCount(0)
})
