import type { Locator, Page } from '@playwright/test'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, openSettingsPage, stubMessageBox, test } from '../../Support/fixtures.ts'

// A stand-in `claude` in this profile's HOME: records argv, and on `mcp add` writes the entry.
function installFakeClaude(profileDir: string): string {
  const home = join(profileDir, 'home')
  const bin = join(home, '.local', 'bin')
  mkdirSync(bin, { recursive: true })
  const cli = join(bin, 'claude')
  writeFileSync(
    cli,
    `#!/bin/sh
echo "$@" >> "$HOME/claude-argv.log"
if [ "$2" = "add" ]; then
  shift 6
  printf '{"mcpServers":{"diffbro":{"command":"%s","args":["%s","%s"]}}}' "$1" "$2" "$3" > "$HOME/.claude.json"
fi
`
  )
  chmodSync(cli, 0o755)
  return join(home, 'claude-argv.log')
}

async function openClaudeSettings(page: Page): Promise<Locator> {
  const dialog = await openSettingsPage(page, 'Claude')
  await dialog.getByLabel('Let Claude apps on this computer use Diff Bro').check()
  await dialog.getByRole('alertdialog').getByRole('button', { name: 'Enable', exact: true }).click()
  return dialog
}

const codeRow = (dialog: Locator): Locator => dialog.locator('.app-row', { hasText: 'Claude Code' })

test('Connect adds Diff Bro to Claude Code for every session', async ({
  app,
  page,
  profileDir
}) => {
  const argvLog = installFakeClaude(profileDir)
  const dialog = await openClaudeSettings(page)
  await expect(codeRow(dialog)).toContainText('Not connected')

  await stubMessageBox(app, 0)
  await codeRow(dialog).getByRole('button', { name: 'Connect' }).click()

  await expect(codeRow(dialog)).toContainText('Connected')
  await expect(
    dialog.getByRole('status').filter({ hasText: 'New Claude Code sessions' })
  ).toBeVisible()
  const argv = readFileSync(argvLog, 'utf8').trim()
  expect(argv).toMatch(/^mcp add --scope user diffbro -- .+ mcp$/)
})

test('cancelling the confirmation runs nothing', async ({ app, page, profileDir }) => {
  const argvLog = installFakeClaude(profileDir)
  const dialog = await openClaudeSettings(page)
  await stubMessageBox(app, 1)
  await codeRow(dialog).getByRole('button', { name: 'Connect' }).click()
  await expect(codeRow(dialog)).toContainText('Not connected')
  expect(() => readFileSync(argvLog, 'utf8')).toThrow()
})

test('without Claude Code installed, the row says so and offers no button', async ({ page }) => {
  const isSystemWide = ['/opt/homebrew/bin/claude', '/usr/local/bin/claude'].some((path) =>
    existsSync(path)
  )
  test.skip(isSystemWide, 'a system-wide claude is installed on this machine')
  const dialog = await openClaudeSettings(page)
  await expect(codeRow(dialog)).toContainText('Not found on this computer')
  await expect(codeRow(dialog).getByRole('button')).toHaveCount(0)
  await expect(dialog.locator('.setup-block code').first()).toContainText(
    'claude mcp add --scope user diffbro'
  )
})
