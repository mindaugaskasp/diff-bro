import { afterEach, describe, expect, it } from 'vitest'
import { armShortcutCapture } from '../../../../src/App/MainProcess/QuickLook/armShortcutCapture'
import { launcherFocus } from '../../../../src/Modules/QuickLook/index'

afterEach(() => {
  armShortcutCapture({}, false)
})

describe('armShortcutCapture', () => {
  it('captures only on a true', () => {
    for (const stated of ['yes', 1, {}, null]) {
      armShortcutCapture({}, stated)
      expect(launcherFocus.isCapturing()).toBe(false)
    }
  })

  // With no page to outlive, the capture ends only when Settings says so.
  it('holds a capture from a sender that is not a page until it is told to stop', () => {
    armShortcutCapture({ sender: 'not a page' }, true)
    expect(launcherFocus.isCapturing()).toBe(true)
    armShortcutCapture({}, false)
    expect(launcherFocus.isCapturing()).toBe(false)
  })
})
