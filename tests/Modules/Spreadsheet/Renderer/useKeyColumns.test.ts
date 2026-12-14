import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { useKeyColumns } from '../../../../src/Modules/Spreadsheet/Renderer/useKeyColumns'
import { mountedIn } from '../../../Shared/Ui/mountedIn'

describe('useKeyColumns', () => {
  it('holds the ticked columns of each sheet apart, in column order', () => {
    const sheet = ref<string | undefined>('Ledger')
    const { answer } = mountedIn(() => useKeyColumns(() => sheet.value))
    answer.toggleKeyColumn(3)
    answer.toggleKeyColumn(1)
    expect(answer.activeKeyColumns.value).toEqual([1, 3])
    sheet.value = 'Notes'
    expect(answer.activeKeyColumns.value).toEqual([])
    answer.toggleKeyColumn(0)
    sheet.value = 'Ledger'
    expect(answer.activeKeyColumns.value).toEqual([1, 3])
    expect([...answer.bySheet.value.keys()]).toEqual(['Ledger', 'Notes'])
  })

  it('unticks a column, and forgets a sheet left with none', () => {
    const { answer } = mountedIn(() => useKeyColumns(() => 'Ledger'))
    answer.toggleKeyColumn(2)
    answer.toggleKeyColumn(4)
    answer.toggleKeyColumn(2)
    expect(answer.activeKeyColumns.value).toEqual([4])
    answer.toggleKeyColumn(4)
    expect(answer.bySheet.value.has('Ledger')).toBe(false)
  })

  it('ticks nothing while no sheet, or an unnamed one, is on show', () => {
    const sheet = ref<string | undefined>(undefined)
    const { answer } = mountedIn(() => useKeyColumns(() => sheet.value))
    answer.toggleKeyColumn(1)
    expect(answer.activeKeyColumns.value).toEqual([])
    sheet.value = ''
    answer.toggleKeyColumn(1)
    expect(answer.bySheet.value.size).toBe(0)
    expect(answer.activeKeyColumns.value).toEqual([])
  })

  it('clears the sheet on show and no other', () => {
    const sheet = ref<string | undefined>('Ledger')
    const { answer } = mountedIn(() => useKeyColumns(() => sheet.value))
    answer.toggleKeyColumn(1)
    sheet.value = 'Notes'
    answer.toggleKeyColumn(2)
    answer.clearKeyColumns()
    expect([...answer.bySheet.value.keys()]).toEqual(['Ledger'])
    sheet.value = undefined
    answer.clearKeyColumns()
    expect([...answer.bySheet.value.keys()]).toEqual(['Ledger'])
  })

  it('forgets every choice when either grid is replaced', async () => {
    const left = ref<unknown>(['first'])
    const { answer } = mountedIn(() => useKeyColumns(() => 'Ledger', [(): unknown => left.value]))
    answer.toggleKeyColumn(1)
    left.value = ['second']
    await nextTick()
    expect(answer.bySheet.value.size).toBe(0)
  })
})
