import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'

const stored = { recentTools: [] }
vi.mock('../../../src/renderer/src/persist', () => ({
  loadPersistedJson: () => stored,
  loadPersisted: () => null,
  savePersisted: () => {}
}))

const { useQuickLookResults } =
  await import('../../../src/renderer/src/composables/useQuickLookResults')

const entry = (id, over = {}) => ({
  id,
  name: id,
  createdAt: 1,
  tags: [],
  language: 'json',
  ...over
})
function shelf(entries) {
  const query = ref('')
  const selected = ref(0)
  return { query, selected, ...useQuickLookResults({ snippets: { entries }, query, selected }) }
}

describe('useQuickLookResults', () => {
  beforeEach(() => {
    stored.recentTools = []
  })

  it('rests the selection on the first row, never on the label above it', () => {
    const h = shelf([entry('pinned', { favorite: true })])
    expect(h.results.value[0]).toMatchObject({ kind: 'label', id: 'pinned' })
    expect(h.selected.value).toBe(1)
  })

  it('lists the tools the main window used last, and re-reads them on reset', () => {
    stored.recentTools = ['base64']
    const h = shelf([entry('a')])
    const recent = () => h.results.value.filter((r) => r.isRecent).map((r) => r.id)
    expect(recent()).toEqual(['base64'])

    stored.recentTools = ['json', 'base64']
    h.reset()
    expect(recent()).toEqual(['json', 'base64'])
  })

  it('ignores a stored value that is not a list', () => {
    stored.recentTools = 'base64'
    expect(shelf([entry('a')]).results.value.some((r) => r.recent)).toBe(false)
  })

  it('opens the tools for a query one matches, and lands just past their header', async () => {
    const h = shelf([entry('a')])
    h.query.value = 'base64'
    await nextTick()
    expect(h.toolsOpen.value).toBe(true)
    expect(h.results.value[h.selected.value]).toMatchObject({ kind: 'command', id: 'base64' })
  })

  it('closing the tools puts the selection back on their header', () => {
    const h = shelf([entry('a')])
    h.toggleTools()
    h.toggleTools()
    expect(h.current.value).toMatchObject({ kind: 'tools' })
  })
})
