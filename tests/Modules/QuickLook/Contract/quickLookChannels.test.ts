import { describe, expect, it } from 'vitest'
import { QUICK_LOOK_CHANNELS } from '../../../../src/Modules/QuickLook/Contract/quickLookChannels'

describe('the quick look channels the preload lists', () => {
  it('are every one the module serves, under its own method', () => {
    expect(QUICK_LOOK_CHANNELS.map((channel) => [channel.name, channel.method])).toEqual([
      ['quicklook:toggle', 'quickLookToggle'],
      ['quicklook:setShortcut', 'quickLookSetShortcut'],
      ['quicklook:hide', 'quickLookHide'],
      ['quicklook:open', 'quickLookOpen'],
      ['quicklook:fit', 'quickLookFit'],
      ['quicklook:pointer', 'quickLookPointer']
    ])
  })
})
