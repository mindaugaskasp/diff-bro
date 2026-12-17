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
    session.leave()
    session.discard()
    expect(useSettingsStore().showRowTags).toBe(false)
    expect(close).toHaveBeenCalledOnce()
  })

  it('drops an unsaved edit as it leaves, then closes, then runs what was waiting', () => {
    const order: string[] = []
    const session = new SettingsDraftSession(draftStores(), () => order.push('close'))
    session.begin()
    useSettingsStore().setShowRowTags(false)
    session.leave(() => order.push(`after:${String(useSettingsStore().showRowTags)}`))
    expect(order).toEqual(['close', 'after:true'])
  })
})
