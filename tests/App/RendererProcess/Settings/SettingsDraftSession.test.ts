import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { draftStores } from '../../../../src/App/RendererProcess/Settings/draftStores'
import { SettingsDraftSession } from '../../../../src/App/RendererProcess/Settings/SettingsDraftSession'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})
afterEach(() => {
  localStorage.clear()
})

describe('SettingsDraftSession', () => {
  it('reads as clean before it begins', () => {
    const session = new SettingsDraftSession(draftStores(), vi.fn())
    useSettingsStore().setShowRowTags(false)
    expect(session.isDirty()).toBe(false)
  })

  it('discards nothing once it has ended', () => {
    const close = vi.fn()
    const session = new SettingsDraftSession(draftStores(), close)
    session.begin()
    useSettingsStore().setShowRowTags(false)
    session.commit()
    session.requestClose()
    session.discard()
    expect(useSettingsStore().showRowTags).toBe(false)
    expect(close).toHaveBeenCalledOnce()
  })

  it('keeps editing on Keep, and forgets what was waiting', () => {
    const after = vi.fn()
    const session = new SettingsDraftSession(draftStores(), vi.fn())
    session.begin()
    useSettingsStore().setShowRowTags(false)
    session.requestClose(after)
    session.answer('keep')
    expect(session.asking.value).toBe(false)
    session.answer('discard')
    expect(after).not.toHaveBeenCalled()
    expect(useSettingsStore().showRowTags).toBe(true)
  })
})
