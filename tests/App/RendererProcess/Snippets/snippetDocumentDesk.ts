import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import SnippetDocument from '../../../../src/App/RendererProcess/Snippets/SnippetDocument.vue'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import type { SnippetEntry } from '../../../../src/Modules/Snippets/Domain/Library/SnippetEntry'
import type { SnippetDraft } from '../../../../src/Modules/Tabs/Domain/Tab/SnippetDraft'
import { type MountOptions, mountComponent } from '../../../Shared/Ui/mountComponent'

type Api = NonNullable<MountOptions['api']>
type Tab = NonNullable<ReturnType<typeof useTabsStore>['activeTab']>

export interface DocumentDesk {
  readonly mounted: ReturnType<typeof mountComponent>
  readonly tab: Tab
  readonly copied: string[]
}

export interface DocumentOpening {
  readonly editing: SnippetDraft
  readonly entries?: readonly SnippetEntry[]
  readonly api?: Api
  readonly isBehind?: boolean
}

const NOT_RUNNING = {
  isEnabled: false,
  path: null,
  version: null,
  stopAfterMinutes: 2,
  candidates: []
}

// Main as the document reaches it: boxes open to what they hold, seals keep
// the text as it was given, and the clipboard takes anything.
function mainFor(copied: string[], api: Api): Api {
  return {
    openText: ({ box }) => Promise.resolve({ ok: true, value: box.data }),
    sealText: ({ plaintext }) =>
      Promise.resolve({ ok: true, value: { iv: 'iv', data: plaintext } }),
    copyText: (text): Promise<{ ok: boolean }> => {
      copied.push(text)
      return Promise.resolve({ ok: true })
    },
    thawView: () => Promise.resolve({ ok: true, value: null }),
    runnerStatus: () =>
      Promise.resolve({
        ok: true,
        value: { python: NOT_RUNNING, php: NOT_RUNNING, curl: NOT_RUNNING }
      }),
    onRunOutput: vi.fn(),
    onRunExit: vi.fn(),
    ...api
  }
}

function openedTab(editing: SnippetDraft, isBehind: boolean): Tab {
  const tabs = useTabsStore()
  tabs.init()
  const id = tabs.openSnippet(editing, '')
  const tab = tabs.tabs.find((candidate) => candidate.id === id)
  if (!tab) throw new Error('the snippet did not open')
  if (isBehind) tabs.activeId = null
  return tab
}

// A snippet document mounted the way App mounts one, on a tab of its own.
export async function openDocument(opening: DocumentOpening): Promise<DocumentDesk> {
  const pinia = createPinia()
  setActivePinia(pinia)
  localStorage.clear()
  const copied: string[] = []
  useSnippetStore().entries = [...(opening.entries ?? [])]
  const tab = openedTab(opening.editing, opening.isBehind === true)
  const mounted = mountComponent(
    SnippetDocument,
    { tab },
    { api: mainFor(copied, opening.api ?? {}), pinia, targets: ['toolbar-doc-actions'] }
  )
  await mounted.settle()
  return { mounted, tab, copied }
}

type Mounted = ReturnType<typeof mountComponent>

export function actionNamed(mounted: Mounted, name: string): HTMLButtonElement {
  const found = mounted
    .findAll('#toolbar-doc-actions button')
    .find((button) => button.getAttribute('aria-label') === name)
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no action named ${name}`)
  return found
}

export function buttonReading(mounted: Mounted, selector: string, text: string): HTMLElement {
  const found = mounted.findAll(selector).find((button) => button.textContent.trim() === text)
  if (!found) throw new Error(`no ${selector} reads ${text}`)
  return found
}

export async function pickMenuRow(mounted: Mounted, label: string): Promise<void> {
  actionNamed(mounted, 'More snippet actions').click()
  await mounted.settle()
  buttonReading(mounted, '.ctx-item', label).click()
  await mounted.settle()
}

export function typeTag(mounted: Mounted, typed: string): void {
  const input = mounted.find('input.taginput', HTMLInputElement)
  input.value = typed
  input.dispatchEvent(new Event('input'))
}

export function pressEscape(target: HTMLElement): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
}

export function savedSnippet(changes: Partial<SnippetEntry> = {}): SnippetEntry {
  return {
    id: 'sn-1',
    aadSalt: 'salt',
    createdAt: 1,
    name: 'Notes',
    secret: false,
    tags: [],
    language: 'plaintext',
    iv: 'iv',
    data: 'saved text',
    history: [],
    ...changes
  }
}
