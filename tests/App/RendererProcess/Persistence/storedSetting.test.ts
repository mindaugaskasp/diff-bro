import { afterEach, describe, expect, it } from 'vitest'
import { storedSetting } from '../../../../src/App/RendererProcess/Persistence/storedSetting'

afterEach(() => {
  localStorage.clear()
})

describe('storedSetting', () => {
  it('reads one field of the settings file', () => {
    localStorage.setItem('diffbro.settings', '{"locale":"lt","recentTools":["json"]}')
    expect(storedSetting('recentTools')).toEqual(['json'])
  })

  it('reads nothing from a settings file that is not an object', () => {
    localStorage.setItem('diffbro.settings', '"just text"')
    expect(storedSetting('locale')).toBeUndefined()
  })

  it('reads nothing where no settings were kept', () => {
    expect(storedSetting('locale')).toBeUndefined()
  })
})
