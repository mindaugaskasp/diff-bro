import { describe, expect, it } from 'vitest'
import FingerprintText from '../../../../src/Modules/Sharing/Renderer/FingerprintText.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const RAW = '5497c60ffb84443a98e29fb5dff7f312'

function eventAfterCopy(event: Event): Event {
  mountComponent(FingerprintText, { fingerprint: RAW }).find('.fingerprint').dispatchEvent(event)
  return event
}

describe('FingerprintText', () => {
  it('shows the fingerprint in groups of four', () => {
    const mounted = mountComponent(FingerprintText, { fingerprint: RAW })
    expect(mounted.find('.fingerprint').textContent).toBe('5497 c60f fb84 443a 98e2 9fb5 dff7 f312')
  })

  it('copies the fingerprint as it is, without the spaces', () => {
    const written = new Map<string, string>()
    const event = new Event('copy', { cancelable: true })
    Object.defineProperty(event, 'clipboardData', {
      value: { setData: (type: string, text: string): void => void written.set(type, text) }
    })
    expect(eventAfterCopy(event).defaultPrevented).toBe(true)
    expect(written.get('text/plain')).toBe(RAW)
  })

  it('leaves a copy with no clipboard to the browser', () => {
    expect(eventAfterCopy(new Event('copy', { cancelable: true })).defaultPrevented).toBe(false)
  })
})
