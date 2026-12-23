import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { storedText } from '../../../../src/App/RendererProcess/Persistence/storedText'
import SnippetHistoryPanel from '../../../../src/App/RendererProcess/Snippets/SnippetHistoryPanel.vue'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import type { SnippetEntry } from '../../../../src/Modules/Snippets/Domain/Library/SnippetEntry'
import { monaco, resetMonaco } from '../../../Characterisation/Editor/fakeMonaco'
import { type MountOptions, mountComponent } from '../../../Shared/Ui/mountComponent'

vi.mock('monaco-editor', async (importOriginal) => {
  const fake = await import('../../../Characterisation/Editor/fakeMonaco')
  return fake.monacoModule(await importOriginal())
})

type Mounted = ReturnType<typeof mountComponent>
type Opening = NonNullable<NonNullable<MountOptions['api']>['openText']>

const HOUR = 3_600_000
const NOW = Date.now()

const opensAsWritten: Opening = ({ box }) => Promise.resolve({ ok: true, value: box.data })
const refusing: Opening = () => Promise.resolve({ ok: false, error: 'vault-key-unavailable' })

function entryWith(changes: Partial<SnippetEntry> = {}): SnippetEntry {
  return {
    id: 'sn-1',
    name: 'Notes',
    secret: false,
    tags: [],
    updatedAt: NOW - HOUR,
    iv: 'iv',
    data: 'current',
    history: [
      { savedAt: NOW - 3 * HOUR, iv: 'iv', data: 'first' },
      { savedAt: NOW - 2 * HOUR, iv: 'iv', data: 'second' }
    ],
    ...changes
  }
}

async function mountPanel(
  entry: SnippetEntry | null,
  api: MountOptions['api'] = { openText: opensAsWritten }
): Promise<Mounted> {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSnippetStore().entries = entry ? [entry] : []
  const mounted = mountComponent(SnippetHistoryPanel, { snippetId: 'sn-1' }, { api, pinia })
  await mounted.settle()
  return mounted
}

const versionButtons = (mounted: Mounted): HTMLElement[] => mounted.findAll('.hist-version')
const bandText = (mounted: Mounted): string =>
  mounted.find('.hist-band').textContent.replaceAll(/\s+/gu, ' ').trim()
const shownPair = (): readonly string[] => {
  const shown = monaco.diffEditors.at(-1)?.shown
  return shown ? [shown.original.text, shown.modified.text] : []
}

function buttonLabelled(mounted: Mounted, label: string): HTMLElement {
  const found = mounted
    .findAll('.hist-band button')
    .find((button) => button.textContent.includes(label))
  if (!found) throw new Error(`no button reads ${label}`)
  return found
}

afterEach(() => {
  resetMonaco()
  localStorage.clear()
})

describe('SnippetHistoryPanel: the versions', () => {
  it('lists the current version first, then the kept ones newest first', async () => {
    const mounted = await mountPanel(entryWith())
    expect(mounted.find('aside.hist-panel').ariaLabel).toBe('History — Notes')
    const labels = versionButtons(mounted).map(
      (button) => button.querySelector('.hv-when')?.textContent
    )
    expect(labels).toEqual(['Current', '2h ago', '3h ago'])
    expect(mounted.find('.hv-meta').textContent).not.toBe('')
  })

  it('says Just now for a version kept within the minute', async () => {
    const mounted = await mountPanel(
      entryWith({ history: [{ savedAt: NOW - 1000, iv: 'iv', data: 'first' }] })
    )
    expect(versionButtons(mounted)[1]?.querySelector('.hv-when')?.textContent).toBe('Just now')
  })

  it('opens on the current version, diffed against the newest kept one', async () => {
    const mounted = await mountPanel(entryWith())
    expect(versionButtons(mounted)[0]?.getAttribute('aria-current')).toBe('true')
    expect(versionButtons(mounted)[1]?.hasAttribute('aria-current')).toBe(false)
    expect(bandText(mounted)).toBe('This is the current version')
    expect(shownPair()).toEqual(['second', 'current'])
  })

  it('diffs an older version against the one before it, and names it against the current', async () => {
    const mounted = await mountPanel(entryWith())
    versionButtons(mounted)[1]?.click()
    await mounted.settle()
    expect(shownPair()).toEqual(['first', 'second'])
    expect(bandText(mounted)).toContain('2h ago→ Current')
  })

  it('diffs the oldest version against nothing', async () => {
    const mounted = await mountPanel(entryWith())
    versionButtons(mounted)[2]?.click()
    await mounted.settle()
    expect(shownPair()).toEqual(['', 'first'])
  })

  it('says when there is nothing earlier yet', async () => {
    const mounted = await mountPanel(entryWith({ history: [] }))
    expect(bandText(mounted)).toBe('No earlier versions yet. The next change keeps this one.')
  })

  it('counts the lines the diff added and removed', async () => {
    const mounted = await mountPanel(entryWith())
    monaco.diffEditors.at(-1)?.finishDiff([
      {
        originalStartLineNumber: 1,
        originalEndLineNumber: 1,
        modifiedStartLineNumber: 1,
        modifiedEndLineNumber: 2
      }
    ])
    await mounted.settle()
    expect(mounted.find('.hb-stats').textContent.replaceAll(/\s+/gu, '')).toBe('+2−1')
  })

  it('draws no diff while there is nothing earlier to compare with', async () => {
    const mounted = await mountPanel(entryWith({ history: [] }))
    expect(mounted.findAll('.hist-diff')).toEqual([])
    expect(monaco.diffEditors).toEqual([])
  })

  it('draws the diff once an earlier version is kept', async () => {
    const mounted = await mountPanel(entryWith({ history: [] }))
    useSnippetStore().entries = [
      entryWith({ data: 'next', history: [{ savedAt: NOW - HOUR, iv: 'iv', data: 'current' }] })
    ]
    await mounted.settle()
    expect(mounted.findAll('.hist-diff')).toHaveLength(1)
    expect(shownPair()).toEqual(['current', 'next'])
    expect(bandText(mounted)).toBe('This is the current version')
  })

  it('counts nothing once no earlier version is left', async () => {
    const mounted = await mountPanel(entryWith())
    monaco.diffEditors.at(-1)?.finishDiff([])
    await mounted.settle()
    expect(mounted.findAll('.hb-stats')).toHaveLength(1)
    useSnippetStore().entries = [entryWith({ history: [] })]
    await mounted.settle()
    expect(mounted.findAll('.hb-stats')).toEqual([])
  })

  it('shows an empty side for a version that does not open', async () => {
    await mountPanel(entryWith(), { openText: refusing })
    expect(shownPair()).toEqual(['', ''])
  })
})

describe('SnippetHistoryPanel: copying a version', () => {
  it('copies the selected version and says so', async () => {
    const copyText = vi.fn(() => Promise.resolve({ ok: true }))
    const mounted = await mountPanel(entryWith(), { openText: opensAsWritten, copyText })
    expect(mounted.findAll('.hist-band button')).toEqual([])
    versionButtons(mounted)[1]?.click()
    await mounted.settle()
    buttonLabelled(mounted, 'Copy this version').click()
    await mounted.settle()
    expect(copyText).toHaveBeenCalledWith('second')
    expect(buttonLabelled(mounted, 'Copied').classList.contains('copied')).toBe(true)
  })

  it('says nothing when the clipboard refused', async () => {
    const copyText = vi.fn(() => Promise.resolve({ ok: false }))
    const mounted = await mountPanel(entryWith(), { openText: opensAsWritten, copyText })
    versionButtons(mounted)[1]?.click()
    await mounted.settle()
    buttonLabelled(mounted, 'Copy this version').click()
    await mounted.settle()
    expect(buttonLabelled(mounted, 'Copy this version').classList.contains('copied')).toBe(false)
  })

  it('copies nothing from an empty version', async () => {
    const copyText = vi.fn(() => Promise.resolve({ ok: true }))
    const emptyFirst = entryWith({ history: [{ savedAt: NOW - HOUR, iv: 'iv', data: '' }] })
    const mounted = await mountPanel(emptyFirst, { openText: opensAsWritten, copyText })
    versionButtons(mounted)[1]?.click()
    await mounted.settle()
    buttonLabelled(mounted, 'Copy this version').click()
    await mounted.settle()
    expect(copyText).not.toHaveBeenCalled()
  })
})

describe('SnippetHistoryPanel: a secret', () => {
  it('opens masked, with no diff in the page, and reveals on request', async () => {
    const mounted = await mountPanel(entryWith({ secret: true }))
    expect(mounted.findAll('.hist-masked .secret-mask')).toHaveLength(1)
    expect(monaco.diffEditors).toEqual([])
    const reveal = buttonLabelled(mounted, 'Show')
    expect(reveal.dataset['tip']).toBe('Show the contents')
    reveal.click()
    await mounted.settle()
    expect(mounted.findAll('.hist-masked')).toEqual([])
    expect(buttonLabelled(mounted, 'Hide').dataset['tip']).toBe('Hide the contents again')
  })

  it('has no mask and nothing to reveal while there is nothing earlier', async () => {
    const mounted = await mountPanel(entryWith({ secret: true, history: [] }))
    expect(mounted.findAll('.hist-diff')).toEqual([])
    expect(mounted.findAll('.hist-band button')).toEqual([])
  })

  it('keeps the counts hidden while masked', async () => {
    const mounted = await mountPanel(entryWith({ secret: true }))
    buttonLabelled(mounted, 'Show').click()
    await mounted.settle()
    monaco.diffEditors.at(-1)?.finishDiff([])
    buttonLabelled(mounted, 'Hide').click()
    await mounted.settle()
    expect(mounted.findAll('.hb-stats')).toEqual([])
  })
})

describe('SnippetHistoryPanel: closing', () => {
  it('asks to close from its button', async () => {
    const mounted = await mountPanel(entryWith())
    mounted.find('.hist-head button').click()
    expect(mounted.emissions('close')).toEqual([[]])
  })

  it('asks to close once the snippet is gone', async () => {
    const mounted = await mountPanel(entryWith())
    useSnippetStore().entries = []
    await mounted.settle()
    expect(mounted.emissions('close')).toEqual([[]])
    expect(mounted.findAll('aside')).toEqual([])
  })

  it('stays open, renamed, when the snippet is saved again', async () => {
    const mounted = await mountPanel(entryWith())
    useSnippetStore().entries = [entryWith({ name: 'Renamed' })]
    await mounted.settle()
    expect(mounted.emissions('close')).toEqual([])
    expect(mounted.find('aside.hist-panel').ariaLabel).toBe('History — Renamed')
  })

  it('shows nothing for a snippet that is not there', async () => {
    const mounted = await mountPanel(null)
    expect(mounted.findAll('aside')).toEqual([])
    expect(mounted.emissions('close')).toEqual([])
  })

  it('shows nothing of a version whose snippet went while it opened', async () => {
    const mounted = await mountPanel(entryWith())
    versionButtons(mounted)[1]?.click()
    useSnippetStore().entries = []
    await mounted.settle()
    expect(shownPair()).toEqual(['second', 'current'])
  })
})

describe('SnippetHistoryPanel: its width', () => {
  it('is widened by a drag from its grip, and kept', async () => {
    const mounted = await mountPanel(entryWith())
    const panel = mounted.find('aside.hist-panel')
    Object.defineProperty(panel.parentElement, 'clientWidth', { value: 2000 })
    mounted.find('.hist-grip').dispatchEvent(new MouseEvent('pointerdown', { clientX: 500 }))
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 400 }))
    window.dispatchEvent(new MouseEvent('pointerup'))
    await mounted.settle()
    expect(panel.style.width).toBe('540px')
    expect(storedText('historyPanel')).toBe('{"width":540}')
  })

  it('goes back to its resting width on a double-click', async () => {
    const mounted = await mountPanel(entryWith())
    const panel = mounted.find('aside.hist-panel')
    Object.defineProperty(panel.parentElement, 'clientWidth', { value: 2000 })
    mounted.find('.hist-grip').dispatchEvent(new MouseEvent('dblclick'))
    await mounted.settle()
    expect(panel.style.width).toBe('440px')
  })

  it('measures against the window once the panel has gone mid-drag', async () => {
    const mounted = await mountPanel(entryWith())
    mounted.find('.hist-grip').dispatchEvent(new MouseEvent('pointerdown', { clientX: 500 }))
    useSnippetStore().entries = []
    await mounted.settle()
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 0 }))
    window.dispatchEvent(new MouseEvent('pointerup'))
    expect(storedText('historyPanel')).toBe(
      JSON.stringify({ width: Math.floor(window.innerWidth * 0.6) })
    )
  })
})
