import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useStopAfter } from '../../../../src/Modules/Runner/Renderer/useStopAfter'
import { PYTHON_ON, runnerHarness } from './runnerHarness'

describe('useStopAfter', () => {
  it('ignores a change that did not come from a field', () => {
    const harness = runnerHarness()
    const stopAfter = useStopAfter({
      store: harness.store,
      language: 'python',
      status: ref(PYTHON_ON)
    })
    const panel = document.createElement('div')
    panel.addEventListener('change', stopAfter.commit)
    panel.dispatchEvent(new Event('change'))
    expect(harness.asked).toEqual([])
    expect('value' in panel).toBe(false)
    expect(stopAfter.minutes.value).toBe(2)
  })

  it('holds no minutes, and empties the field, before main has answered', () => {
    const harness = runnerHarness()
    const stopAfter = useStopAfter({ store: harness.store, language: 'python', status: ref(null) })
    const field = document.createElement('input')
    field.addEventListener('change', stopAfter.commit)
    field.value = '1.5'
    field.dispatchEvent(new Event('change'))
    expect(stopAfter.minutes.value).toBeNull()
    expect(field.value).toBe('')
    expect(harness.asked).toEqual([])
  })
})
