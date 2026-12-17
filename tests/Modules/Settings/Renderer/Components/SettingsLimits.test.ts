import { describe, expect, it } from 'vitest'
import SettingsLimits from '../../../../../src/Modules/Settings/Renderer/Components/SettingsLimits.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { settingsStoreOver } from './settingsStoreOver'

const fields = (root: HTMLElement): HTMLInputElement[] => [
  ...root.querySelectorAll<HTMLInputElement>('input[type="number"]')
]

const enterAll = (root: HTMLElement, typed: readonly string[]): void => {
  for (const [index, field] of fields(root).entries()) {
    Object.assign(field, { value: typed[index] })
    field.dispatchEvent(new Event('change'))
  }
}

describe('SettingsLimits', () => {
  it('shows every limit as the settings hold it, with its range', () => {
    const { store } = settingsStoreOver({
      fileSizeLimitsMb: { text: 30 },
      maxSnippetSizeKb: 1024,
      maxExportHeightPx: 4000
    })
    const limits = mountComponent(SettingsLimits, { store })
    expect(
      fields(limits.root).map((field) => [field.value, field.min, field.max, field.step])
    ).toEqual([
      ['30', '1', '200', ''],
      ['25', '1', '100', ''],
      ['1024', '16', '8192', ''],
      ['4000', '1000', '12000', '500']
    ])
    expect(
      limits
        .findAll('label.row')
        .map((row) => [...row.querySelectorAll('.name, .unit')].map((part) => part.textContent))
    ).toEqual([
      ['Text or code file', 'MB'],
      ['Spreadsheet', 'MB'],
      ['Snippet', 'KB'],
      ['Diff image height', 'px']
    ])
    expect(limits.find('h4').textContent).toBe('Limits')
    expect(limits.findAll('label.row .measure > input + .unit')).toHaveLength(4)
  })

  it('keeps what is entered, put back in range', async () => {
    const { store, written } = settingsStoreOver()
    const limits = mountComponent(SettingsLimits, { store })
    enterAll(limits.root, ['40', '900', '2048', '1'])
    await limits.settle()
    expect(store.fileSizeLimitMb('text')).toBe(40)
    expect(store.fileSizeLimitMb('spreadsheet')).toBe(100)
    expect([store.maxSnippetSizeKb, store.maxExportHeightPx]).toEqual([2048, 1000])
    expect(written()).toMatchObject({ maxSnippetSizeKb: 2048, maxExportHeightPx: 1000 })
    expect(fields(limits.root).map((field) => field.value)).toEqual(['40', '100', '2048', '1000'])
  })
})
