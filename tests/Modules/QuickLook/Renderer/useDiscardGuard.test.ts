import { describe, expect, it, vi } from 'vitest'
import { type Ref, computed, nextTick, ref } from 'vue'
import { useDiscardGuard } from '../../../../src/Modules/QuickLook/Renderer/useDiscardGuard'

function guardOver(isDirty: boolean): ReturnType<typeof useDiscardGuard> & {
  readonly cancel: ReturnType<typeof vi.fn>
  readonly body: Ref<string>
  readonly language: Ref<string>
} {
  const body = ref('text')
  const language = ref('auto')
  const cancel = vi.fn()
  const guard = useDiscardGuard({
    isDirty: computed(() => isDirty),
    isComposing: ref(true),
    name: ref(''),
    body,
    language,
    cancel
  })
  return { ...guard, cancel, body, language }
}

describe('backing out of the sheet', () => {
  it('asks first when there is unsaved work, and drops it only on Discard', () => {
    const guard = guardOver(true)
    guard.back()
    expect(guard.isAsking.value).toBe(true)
    expect(guard.cancel).not.toHaveBeenCalled()
    guard.discard()
    expect(guard.isAsking.value).toBe(false)
    expect(guard.cancel).toHaveBeenCalledOnce()
  })

  it('leaves at once with nothing to lose', () => {
    const guard = guardOver(false)
    guard.back()
    expect(guard.isAsking.value).toBe(false)
    expect(guard.cancel).toHaveBeenCalledOnce()
  })

  it('stops asking once the writer writes on', async () => {
    const guard = guardOver(true)
    guard.back()
    guard.body.value = 'more text'
    await nextTick()
    expect(guard.isAsking.value).toBe(false)
  })

  it('stops asking once the language is changed too', async () => {
    const guard = guardOver(true)
    guard.back()
    guard.language.value = 'sql'
    await nextTick()
    expect(guard.isAsking.value).toBe(false)
  })
})
