import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { type ComputedRef, reactive } from 'vue'
import { useVaultStore } from '../../../src/App/RendererProcess/Vault/useVaultStore'
import type { SavedDiff } from '../../../src/Modules/Vault/Domain/SavedDiff'
import { type DiffRow, OWN_GROUPS, RECEIVED_GROUPS, type RowFilter, useDiffRows } from './subject'

const savedDiff = (id: string, extra: Partial<SavedDiff> = {}): SavedDiff => ({
  id,
  name: id,
  createdAt: 0,
  expiresAt: null,
  from: null,
  order: 0,
  format: null,
  favorite: false,
  tags: [],
  sharedTo: [],
  iv: '',
  data: '',
  ...extra
})

const filter = reactive<RowFilter>({ search: '', tags: [] })
const filterOf = (): RowFilter => filter

beforeEach(() => {
  setActivePinia(createPinia())
  useVaultStore().entries = [
    savedDiff('alpha', { tags: ['finance'] }),
    savedDiff('beta', { favorite: true }),
    savedDiff('gamma', { from: 'fp', tags: ['finance'] })
  ]
  filter.search = ''
  filter.tags = []
})

const names = (rows: ComputedRef<DiffRow[]>): string[] => rows.value.map((row) => row.entry.name)

describe('useDiffRows', () => {
  it('lists your own diffs starred first, and only the received ones in the other', () => {
    expect(names(useDiffRows(filterOf, OWN_GROUPS).rows)).toEqual(['beta', 'alpha'])
    expect(names(useDiffRows(filterOf, RECEIVED_GROUPS).rows)).toEqual(['gamma'])
  })

  it('narrows by search and by tag, and says when a filter is on', () => {
    const own = useDiffRows(filterOf, OWN_GROUPS)
    expect(own.filtering.value).toBe(false)
    filter.tags = ['finance']
    expect(names(own.rows)).toEqual(['alpha'])
    expect(own.filtering.value).toBe(true)
    filter.tags = []
    filter.search = ' BET '
    expect(names(own.rows)).toEqual(['beta'])
    expect(own.filtering.value).toBe(true)
  })

  it('places each row by its index in the full group', () => {
    filter.search = 'alpha'
    const [row] = useDiffRows(filterOf, OWN_GROUPS).rows.value
    expect(row).toMatchObject({ group: 'ownActive', index: 0 })
  })

  it('finds a diff by a tag the search runs into, and by nothing a blank search holds', () => {
    filter.search = 'fin'
    expect(names(useDiffRows(filterOf, OWN_GROUPS).rows)).toEqual(['alpha'])
    filter.search = '   '
    const own = useDiffRows(filterOf, OWN_GROUPS)
    expect([names(own.rows), own.filtering.value]).toEqual([['beta', 'alpha'], false])
  })

  it('hands back the diffs themselves in the order of the rows', () => {
    const own = useDiffRows(filterOf, OWN_GROUPS)
    expect(own.items.value.map((entry) => entry.id)).toEqual(['beta', 'alpha'])
    expect(own.rows.value.map((row) => row.group)).toEqual(['favoritesOwn', 'ownActive'])
  })
})
