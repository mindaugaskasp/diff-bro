import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, firstReadyPage, freshProfileDir, launchApp, test } from '../../Support/fixtures.ts'

// Settings hold no work, so a damaged file may fall back to the defaults, but never stop a launch.
test('a settings file that does not parse still launches, on the default theme', async () => {
  const dir = freshProfileDir()
  writeFileSync(join(dir, 'settings.json'), '{ "theme": "neo')
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    const thrown: string[] = []
    page.on('pageerror', (error) => thrown.push(error.message))
    await expect(page.locator('.start-surface')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(page.getByRole('dialog', { name: 'Something went wrong' })).toHaveCount(0)
    expect(thrown).toEqual([])
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
