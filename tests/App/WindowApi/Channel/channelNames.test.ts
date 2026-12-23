import { describe, expect, it } from 'vitest'
import { CHANNEL_NAMES } from '../../../../src/App/WindowApi/Channel/channelNames'
import { CHANNELS } from '../../../../src/App/WindowApi/Channel/channels'

// The preload builds window.api from this list so it never constructs a
// schema; a channel added to one and not the other fails here.
describe('the names the preload forwards', () => {
  it('are every channel, method then name, in the order they are listed', () => {
    expect(CHANNEL_NAMES).toEqual(CHANNELS.map(({ method, name }) => ({ method, name })))
  })
})
