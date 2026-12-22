import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { spawn } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { z } from '../../../../src/Shared/Kernel/z.ts'
import {
  closeSettings,
  docActions,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  markSecret,
  openNewSnippet,
  openSettingsPage,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { ELECTRON_BINARY, MAIN_ENTRY, launchEnv } from '../../Support/secondLaunch.ts'
import { typeInEditor } from '../../Support/monaco.ts'

// Only a real second process can show it reading what the app wrote, under the grant it signed.

// Playwright launches the app on Chromium's mock keychain; its vault key opens only under the same.
const mcpArgs = (profileDir: string): string[] => [
  MAIN_ENTRY,
  `--user-data-dir=${profileDir}`,
  '--use-mock-keychain',
  'mcp'
]

const ReplySchema = z.object({
  id: z.unknown(),
  result: z.unknown().optional(),
  error: z.unknown().optional()
})
type Reply = z.infer<typeof ReplySchema>

const ToolTextSchema = z.object({ content: z.array(z.object({ text: z.string() })) })
const SnippetRowsSchema = z.array(z.object({ id: z.string(), name: z.string() }))
const ToolNamesSchema = z.object({
  result: z.object({ tools: z.array(z.object({ name: z.string() })) }).optional()
})
const ServerNameSchema = z.object({
  result: z.object({ serverInfo: z.object({ name: z.string() }) })
})
const ErrorCodeSchema = z.object({ error: z.object({ code: z.number() }) })
const ToolErrorSchema = z.object({ isError: z.boolean().optional() })

interface McpClient {
  readonly request: (method: string, params?: unknown) => Promise<Reply>
  readonly callTool: (name: string, args?: Record<string, unknown>) => Promise<unknown>
  readonly close: () => void
}

function mcpClient(profileDir: string): McpClient {
  const child = spawn(ELECTRON_BINARY, mcpArgs(profileDir), { env: launchEnv(profileDir) })
  const waiting = new Map<unknown, (reply: Reply) => void>()
  createInterface({ input: child.stdout }).on('line', (line) => {
    const reply = ReplySchema.parse(JSON.parse(line))
    waiting.get(reply.id)?.(reply)
  })
  let nextId = 1
  const request = (method: string, params?: unknown): Promise<Reply> =>
    new Promise((resolve) => {
      const id = nextId++
      waiting.set(id, resolve)
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    })
  const callTool = async (name: string, args: Record<string, unknown> = {}): Promise<unknown> =>
    (await request('tools/call', { name, arguments: args })).result
  return {
    request,
    callTool,
    close: (): void => {
      child.stdin.end()
    }
  }
}

function toolText(answer: unknown): string {
  const [first] = ToolTextSchema.parse(answer).content
  if (first === undefined) throw new Error('the tool answered no content')
  return first.text
}

const snippetRows = async (
  client: McpClient,
  query?: string
): Promise<z.infer<typeof SnippetRowsSchema>> =>
  SnippetRowsSchema.parse(
    JSON.parse(
      toolText(await client.callTool('list_snippets', query === undefined ? {} : { query }))
    )
  )

const errorCode = async (client: McpClient): Promise<number> =>
  ErrorCodeSchema.parse(await client.request('tools/list')).error.code

async function createSnippet(
  ...[page, name, body, { isSecret = false } = {}]: [Page, string, string, { isSecret?: boolean }?]
): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(editor, body)
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
  if (isSecret) await markSecret(page, name)
}

const openClaudeSettings = (page: Page): Promise<Locator> => openSettingsPage(page, 'Claude')

async function enableWith(page: Page, scopes: readonly string[]): Promise<Locator> {
  const dialog = await openClaudeSettings(page)
  await dialog.getByLabel('Let Claude apps on this computer use Diff Bro').check()
  const warning = dialog.getByRole('alertdialog')
  await expect(warning).toContainText('never shared')
  await warning.getByRole('button', { name: 'Enable', exact: true }).click()
  for (const scope of scopes) await dialog.getByLabel(scope).check()
  return dialog
}

// A ticked box is the click, not the signed grant: wait for main to have written it.
const toolNames = async (client: McpClient): Promise<string[]> =>
  ToolNamesSchema.parse(await client.request('tools/list')).result?.tools.map(
    (tool) => tool.name
  ) ?? []
const grantReaches = (client: McpClient, names: readonly string[]): Promise<void> =>
  expect.poll(() => toolNames(client)).toEqual(names)

test('the connection is off until the user confirms the warning', async ({ page, profileDir }) => {
  const client = mcpClient(profileDir)
  try {
    const init = await client.request('initialize', { protocolVersion: '2025-06-18' })
    expect(ServerNameSchema.parse(init).result.serverInfo.name).toBe('diffbro')
    expect(await errorCode(client)).toBe(-32001)

    const dialog = await openClaudeSettings(page)
    await expect(
      dialog.getByLabel('Let Claude apps on this computer use Diff Bro')
    ).not.toBeChecked()
    await expect(dialog.locator('.claude-settings .setting-toggle + .setting-note')).toHaveText(
      'Once on, you choose which snippets and saved diffs Claude can read. Your Claude app sends what it reads to Anthropic.'
    )
    await dialog.getByLabel('Let Claude apps on this computer use Diff Bro').check()
    await dialog.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click()
    await expect(
      dialog.getByLabel('Let Claude apps on this computer use Diff Bro')
    ).not.toBeChecked()
    expect(await errorCode(client)).toBe(-32001)
  } finally {
    client.close()
  }
})

test('Claude reads allowed snippets, never a secret, and its proposal is reviewed in Snippets', async ({
  page,
  profileDir
}) => {
  await createSnippet(page, 'Deploy notes', 'kubectl rollout restart')
  await createSnippet(page, 'Prod token', 'sk-live-0123', { isSecret: true })
  const settings = await enableWith(page, ['Read snippets', 'Offer new snippets'])
  await expect(
    settings.locator('.claude-settings .setting-toggle + .setting-note').first()
  ).toHaveText(
    'Claude can read the snippets and saved diffs you allow below. Your Claude app sends what it reads to Anthropic.'
  )
  await closeSettings(page)

  const client = mcpClient(profileDir)
  try {
    await grantReaches(client, ['list_snippets', 'get_snippet', 'propose_snippet'])

    const names = (await snippetRows(client)).map((row) => row.name)
    expect(names).toContain('Deploy notes')
    expect(names).not.toContain('Prod token')
    const [deploy] = await snippetRows(client, 'deploy')
    if (deploy === undefined) throw new Error('no snippet matched "deploy"')
    const read = z
      .object({ content: z.string() })
      .parse(JSON.parse(toolText(await client.callTool('get_snippet', { id: deploy.id }))))
    expect(read.content).toBe('kubectl rollout restart')

    const proposed = await client.callTool('propose_snippet', {
      name: 'Rollback',
      content: 'kubectl rollout undo',
      note: 'The inverse of Deploy notes'
    })
    expect(ToolErrorSchema.parse(proposed).isError).toBeUndefined()
  } finally {
    client.close()
  }

  await showPanel(page, 'snippets')
  await expect(page.locator('.sidebar-nav [data-value="snippets"]')).toHaveAttribute(
    'aria-label',
    'Snippets, 1 from Claude'
  )
  const group = page.getByRole('region', { name: 'From Claude' })
  await expect(group.locator('.pg-head .count-chip')).toHaveText('1')

  await group.getByRole('button', { name: /Rollback/ }).click()
  const bar = page.getByRole('region', { name: 'Proposed by Claude' })
  await expect(bar).toContainText('The inverse of Deploy notes')
  await expect(docActions(page).getByRole('button', { name: 'Save', exact: true })).toHaveCount(0)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('Snippet name…').fill('Rollback api')
  await bar.getByRole('button', { name: 'Accept · add to Snippets' }).click()
  await expect(bar).toHaveCount(0)
  await expect(group).toHaveCount(0)
  const saved = page.locator('.snippets-section .row', { hasText: 'Rollback api' }).first()
  await expect(saved).toBeVisible()

  await page.locator('.proposal-undo').getByRole('button', { name: 'Undo' }).click()
  await expect(saved).toHaveCount(0)
  await expect(group.locator('.pg-head .count-chip')).toHaveText('1')
})

test('proposed comparisons wait atop Diffs and are accepted together', async ({
  page,
  profileDir
}) => {
  await enableWith(page, ['Offer new comparisons'])
  await closeSettings(page)
  const client = mcpClient(profileDir)
  try {
    await grantReaches(client, ['propose_comparison'])
    for (const name of ['prod ↔ staging', 'v1 ↔ v2']) {
      const proposed = await client.callTool('propose_comparison', { name, left: 'a', right: 'b' })
      expect(ToolErrorSchema.parse(proposed).isError).toBeUndefined()
    }
  } finally {
    client.close()
  }

  await showPanel(page, 'diffs')
  const group = page.getByRole('region', { name: 'From Claude' })
  await expect(group.locator('.pg-head .count-chip')).toHaveText('2')
  await group.getByRole('button', { name: 'Select' }).click()
  await group.getByRole('button', { name: /prod ↔ staging/ }).click()
  await group.getByRole('button', { name: /v1 ↔ v2/ }).click()
  await group.getByRole('button', { name: 'Accept 2' }).click()

  await expect(group).toHaveCount(0)
  await expect(page.locator('.proposal-undo')).toContainText('Accepted 2 proposals')
  await expect(page.locator('li.diff', { hasText: 'prod ↔ staging' })).toBeVisible()
  await expect(page.locator('li.diff', { hasText: 'v1 ↔ v2' })).toBeVisible()
})

// A Claude app may start this before DiffBro has ever made a vault key.
test('a session started before the app has a key sees the grant once given', async () => {
  const dir = freshProfileDir()
  const client = mcpClient(dir)
  let app: ElectronApplication | undefined
  try {
    expect(await errorCode(client)).toBe(-32001)
    expect(existsSync(join(dir, 'vault.key'))).toBe(false)
    app = await launchApp(dir)
    const page = await firstReadyPage(app)
    await enableWith(page, ['Read snippets'])
    await grantReaches(client, ['list_snippets', 'get_snippet'])
  } finally {
    client.close()
    await app?.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('unticking the switch revokes access at the next call', async ({ page, profileDir }) => {
  const dialog = await enableWith(page, ['Read snippets'])
  const client = mcpClient(profileDir)
  try {
    await grantReaches(client, ['list_snippets', 'get_snippet'])
    await dialog.getByLabel('Let Claude apps on this computer use Diff Bro').uncheck()
    await expect(dialog.getByLabel('Read snippets')).toHaveCount(0)
    expect(await errorCode(client)).toBe(-32001)
  } finally {
    client.close()
  }
})

test('the activity list names what Claude touched', async ({ page, profileDir }) => {
  await createSnippet(page, 'Deploy notes', 'kubectl rollout restart')
  const dialog = await enableWith(page, ['Read snippets'])
  const client = mcpClient(profileDir)
  try {
    await grantReaches(client, ['list_snippets', 'get_snippet'])
    const [first] = await snippetRows(client, 'deploy')
    if (first === undefined) throw new Error('no snippet matched "deploy"')
    await client.callTool('get_snippet', { id: first.id })
  } finally {
    client.close()
  }
  await openSettingsPage(page, 'Logs')
  await openSettingsPage(page, 'Claude')
  const activity = dialog.locator('.activity-list')
  await expect(activity.locator('li').first()).toContainText('get_snippet')
  await expect(activity.locator('li').first()).toContainText('Deploy notes')
  await expect(activity).not.toContainText('kubectl')
})
