import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import { type LegacyTrayApi, legacyTrayApi } from '../../../../src/App/WindowApi/Tray/legacyTrayApi'

type Sent = [name: string, request: unknown]

function answering(answer: unknown): { api: LegacyTrayApi; sent: Sent[] } {
  const sent: Sent[] = []
  const modules = composePreload(async (name, request) => {
    sent.push([name, request])
    return Promise.resolve(answer)
  })
  return { api: legacyTrayApi(modules), sent }
}

describe('legacyTrayApi', () => {
  it('answers the two questions as plain booleans', async () => {
    const { api, sent } = answering({ ok: true, value: true })
    await expect(api.traySupported()).resolves.toBe(true)
    await expect(api.startAtLogin()).resolves.toBe(true)
    expect(sent).toEqual([
      ['tray:supported', {}],
      ['app:startAtLogin', {}]
    ])
  })

  it('reads an answer that is not a success as no', async () => {
    const { api } = answering({ ok: false, error: 'refused' })
    await expect(api.traySupported()).resolves.toBe(false)
    await expect(api.startAtLogin()).resolves.toBe(false)
  })

  // Only a true turns it on: anything else the renderer passes is sent as off.
  it('sends only a true as on, and answers whether the OS took it', async () => {
    const { api, sent } = answering({ ok: true, value: false })
    await expect(api.setStartAtLogin('yes')).resolves.toEqual({ ok: true, openAtLogin: false })
    await api.setStartAtLogin(true)
    expect(sent).toEqual([
      ['app:setStartAtLogin', false],
      ['app:setStartAtLogin', true]
    ])
  })

  it('passes on a platform with no tray as unsupported', async () => {
    const { api } = answering({ ok: false, error: 'unsupported' })
    await expect(api.setStartAtLogin(true)).resolves.toEqual({ ok: false, error: 'unsupported' })
  })
})
