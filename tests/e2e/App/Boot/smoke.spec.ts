import { expect, test } from '../../Support/fixtures.ts'

// The built main, preload and renderer boot together and paint; a preload that
// failed to bridge window.api kills the renderer on mount, so this guards the IPC surface too.
test('boots to the empty-state diff view in a single window', async ({ app, page }) => {
  expect(app.windows()).toHaveLength(1)
  // The title carries window.api.appVersion, so the sync version bridge resolved.
  await expect(page).toHaveTitle(/^Diff Bro v\d+\.\d+\.\d+/)
  await expect(page.getByText('What are you comparing?')).toBeVisible()
  // Home lists seeded snippets only once the preload-backed stores have hydrated.
  await expect(page.getByRole('navigation', { name: 'Sidebar' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Recent' })).toBeVisible()
})
