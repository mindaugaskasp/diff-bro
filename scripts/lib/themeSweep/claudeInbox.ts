import type { Page } from '@playwright/test'
import { spawn } from 'node:child_process'
import { ELECTRON, MAIN } from './appPaths.ts'
import { closeSettingsDialog, showPanel } from './pageSteps.ts'
import { launchEnv } from './secondLaunch.ts'
import { openClaudePane } from './settingsPanes.ts'
import { swapInProposals } from './storeEdits.ts'

const PROPOSAL_CALL = {
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: {
    name: 'propose_snippet',
    arguments: {
      name: 'Rollback',
      content: 'kubectl rollout undo',
      note: 'The inverse of the deploy'
    }
  }
}

function mcpAnswer(profileDir: string): Promise<string> {
  const args = [MAIN, `--user-data-dir=${profileDir}`, '--use-mock-keychain', 'mcp']
  const child = spawn(ELECTRON, args, { env: launchEnv() })
  let out = ''
  child.stdout.on('data', (chunk: Buffer) => {
    out += chunk.toString()
  })
  child.stdin.end(`${JSON.stringify(PROPOSAL_CALL)}\n`)
  return new Promise((resolve) => {
    child.on('exit', () => {
      resolve(out)
    })
  })
}

// Retried while the grant the pane just signed is still on its way to disk.
async function proposeOverMcp(profileDir: string): Promise<void> {
  for (let attempt = 0; attempt < 10; attempt++) {
    if ((await mcpAnswer(profileDir)).includes('proposalId')) return
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  throw new Error('diffbro mcp never accepted the proposal')
}

let isInboxSeeded = false

export async function seedClaudeInbox(page: Page, profileDir: string): Promise<void> {
  if (isInboxSeeded) return
  const dlg = await openClaudePane(page)
  await dlg.getByLabel('Let Claude apps on this computer use Diff Bro').check()
  await dlg.getByRole('alertdialog').getByRole('button', { name: 'Enable', exact: true }).click()
  await dlg.getByLabel('Offer new snippets').check()
  await closeSettingsDialog(page)
  await proposeOverMcp(profileDir)
  isInboxSeeded = true
}

export async function fakeProposals(page: Page): Promise<void> {
  await swapInProposals(page)
  await showPanel(page, 'snippets')
  await page.locator('.proposals .pg-head .btn-ghost').waitFor()
}
