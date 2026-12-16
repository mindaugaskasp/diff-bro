import type { Page } from '@playwright/test'
import { piniaStore } from './rendererBridge.ts'
import type { ClaudeStore, VaultStore } from './storeShapes.ts'

export async function patchStore(
  page: Page,
  id: string,
  patch: Readonly<Record<string, unknown>>
): Promise<void> {
  const store = await piniaStore<object>(page, id)
  await store.evaluate((target, changes) => {
    Object.assign(target, changes)
  }, patch)
  await store.dispose()
}

// A saved sample would fill the Diffs section that sidebar-affordances needs empty.
export async function forgetSavedSamples(page: Page): Promise<void> {
  const vault = await piniaStore<VaultStore>(page, 'vault')
  await vault.evaluate((store) => {
    for (const entry of store.entries.filter((saved) => saved.tags?.includes('example')))
      store.remove(entry.id)
  })
  await vault.dispose()
}

const SWEEP_PROPOSALS = ['Rollback', 'Restart api', 'Drain a node'].map((name, i) => ({
  id: `sweep-${String(i)}`,
  kind: 'snippet',
  name,
  tags: []
}))

// Three proposals without the MCP round trip; the real inbox is kept aside to put back.
export async function swapInProposals(page: Page): Promise<void> {
  const claude = await piniaStore<ClaudeStore>(page, 'claude')
  await claude.evaluate((store, proposals) => {
    Reflect.set(globalThis, 'sweepInbox', store.inbox)
    Object.assign(store, { inbox: proposals })
  }, SWEEP_PROPOSALS)
  await claude.dispose()
}

export async function restoreProposals(page: Page): Promise<void> {
  const claude = await piniaStore<ClaudeStore>(page, 'claude')
  await claude.evaluate((store) => {
    const saved: unknown = Reflect.get(globalThis, 'sweepInbox')
    Object.assign(store, { inbox: saved ?? [] })
  })
  await claude.dispose()
}
