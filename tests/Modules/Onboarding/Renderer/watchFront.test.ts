import { afterEach, describe, expect, it } from 'vitest'
import { effectScope } from 'vue'
import { watchFront } from '../../../../src/Modules/Onboarding/Renderer/watchFront'

afterEach(() => {
  Reflect.deleteProperty(document, 'visibilityState')
})

describe('the window hidden', () => {
  it('is not the window coming to the front', () => {
    const days: string[] = []
    const scope = effectScope()
    scope.run(() => {
      watchFront({ noteFront: (day) => days.push(day), today: () => '2026-12-13' })
    })
    const before = days.length
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    scope.stop()
    expect(days.length).toBe(before)
  })
})
