import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import { lanApi } from '../../../../src/App/WindowApi/LAN/lanApi'

const EVENT_CHANNELS = [
  'lan:changed',
  'lan:pairing',
  'lan:itemArrived',
  'lan:itemsChanged',
  'lan:revoked'
]

function lanApiOver(sent: string[], heard: string[]): ReturnType<typeof lanApi> {
  const modules = composePreload((name) => {
    sent.push(name)
    return Promise.resolve({ ok: true, value: null })
  })
  return lanApi(modules, (channel, listener) => {
    heard.push(channel)
    listener(`told on ${channel}`)
    return (): void => undefined
  })
}

describe('lanApi', () => {
  it('hears each sharing event on its own channel', () => {
    const heard: string[] = []
    const api = lanApiOver([], heard)
    const told: unknown[] = []
    const listener = (message: unknown): void => {
      told.push(message)
    }
    api.onLanChanged(listener)
    api.onLanPairing(listener)
    api.onLanItemArrived(listener)
    api.onLanItemsChanged(listener)
    api.onLanRevoked(listener)
    expect(heard).toEqual(EVENT_CHANNELS)
    expect(told).toEqual(EVENT_CHANNELS.map((channel) => `told on ${channel}`))
  })

  it('sends a call on the module channel it names', async () => {
    const sent: string[] = []
    await lanApiOver(sent, []).sharingState({})
    expect(sent).toEqual(['lan:state'])
  })
})
