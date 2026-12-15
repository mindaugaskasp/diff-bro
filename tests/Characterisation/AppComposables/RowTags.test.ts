import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useRowTags } from './subject'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

describe('the tag word a row shows', () => {
  it('is the row’s tags while the setting is on, as it is by default', () => {
    const tags = useRowTags(() => ['finance', 'q3'])
    expect([tags.showing.value, tags.shown.value]).toEqual([true, ['finance', 'q3']])
  })

  it('is nothing once the setting is off, and comes back with it', () => {
    const tags = useRowTags(() => ['finance'])
    useSettingsStore().setShowRowTags(false)
    expect([tags.showing.value, tags.shown.value]).toEqual([false, []])
    useSettingsStore().setShowRowTags(true)
    expect([tags.showing.value, tags.shown.value]).toEqual([true, ['finance']])
  })

  it('follows the row’s own tags as they change', () => {
    const own = ref(['finance'])
    const tags = useRowTags(() => own.value)
    own.value = ['ops']
    expect(tags.shown.value).toEqual(['ops'])
  })
})
