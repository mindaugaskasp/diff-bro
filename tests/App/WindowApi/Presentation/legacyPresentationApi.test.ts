import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import {
  type LegacyPresentationApi,
  legacyPresentationApi
} from '../../../../src/App/WindowApi/Presentation/legacyPresentationApi'

type Sent = [name: string, request: unknown]

function answering(answer: unknown): { api: LegacyPresentationApi; sent: Sent[] } {
  const sent: Sent[] = []
  const modules = composePreload(async (name, request) => {
    sent.push([name, request])
    return Promise.resolve(answer)
  })
  return { api: legacyPresentationApi(modules), sent }
}

describe('legacyPresentationApi', () => {
  it('reads with no flag and sets with a boolean, answering the state as a boolean', async () => {
    const { api, sent } = answering({ ok: true, value: true })
    await expect(api.isFullScreen()).resolves.toBe(true)
    await expect(api.setFullScreen(true)).resolves.toBe(true)
    expect(sent).toEqual([
      ['window:fullscreen-state', undefined],
      ['window:fullscreen-state', true]
    ])
  })

  // Only a true enters full screen: anything else the renderer passes is sent as false.
  it('sends anything but true as false', async () => {
    const { api, sent } = answering({ ok: true, value: false })
    await expect(api.setFullScreen('yes')).resolves.toBe(false)
    expect(sent).toEqual([['window:fullscreen-state', false]])
  })

  it('reads an answer that is not a success as not full screen', async () => {
    const { api } = answering({ ok: false, error: 'refused' })
    await expect(api.isFullScreen()).resolves.toBe(false)
    await expect(api.setFullScreen(true)).resolves.toBe(false)
  })
})
