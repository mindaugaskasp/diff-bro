import { describe, expect, it } from 'vitest'
import { comboboxLinks } from '../../../../src/Shared/Ui/Search/comboboxLinks'
import { optionId } from '../../../../src/Shared/Ui/Search/optionId'

describe('comboboxLinks', () => {
  it('ties a search box to its list and to the option the keys are on', () => {
    expect(comboboxLinks('cp-list', 3)).toEqual({
      role: 'combobox',
      'aria-autocomplete': 'list',
      'aria-expanded': true,
      'aria-controls': 'cp-list',
      'aria-activedescendant': optionId('cp-list', 3)
    })
  })

  it('names no option, and reads as collapsed, while the list offers none', () => {
    expect(comboboxLinks('cp-list', null)).toEqual({
      role: 'combobox',
      'aria-autocomplete': 'list',
      'aria-expanded': false,
      'aria-controls': 'cp-list',
      'aria-activedescendant': undefined
    })
  })
})

describe('optionId', () => {
  it('is the list’s id and the option’s place', () => {
    expect(optionId('ql-results', 0)).toBe('ql-results-option-0')
  })
})
