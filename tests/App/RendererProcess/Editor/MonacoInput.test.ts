import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { MonacoInput } from '../../../../src/App/RendererProcess/Editor/MonacoInput'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('an input with no container', () => {
  it('has no editor, finds nothing, and reads its switch', () => {
    const readOnly = ref(true)
    const input = new MonacoInput({
      container: ref(null),
      content: ref(''),
      language: ref('json'),
      readOnly
    })
    input.create()
    input.openFind(true)
    expect([input.current(), input.ready.value, input.isReadOnly()]).toEqual([null, false, true])
    readOnly.value = false
    expect(input.isReadOnly()).toBe(false)
  })
})
