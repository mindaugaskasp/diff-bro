import { describe, expect, it } from 'vitest'
import { loginItem, shortcutDesk } from '../../../../src/App/RendererProcess/Settings/settingsDesks'
import { recordingApi } from '../recordingApi'

const answering = (answer: unknown) => async (): Promise<unknown> => Promise.resolve(answer)

describe('loginItem', () => {
  it('asks main whether the app starts at login, and turns it', async () => {
    const api = recordingApi({ startAtLogin: answering(true) })
    await expect(loginItem.isOn()).resolves.toBe(true)
    await loginItem.turn(false)
    expect(api.callsTo('setStartAtLogin')).toEqual([[false]])
  })

  it('reads anything but yes as off', async () => {
    recordingApi({ startAtLogin: answering({ error: 'unsupported' }) })
    await expect(loginItem.isOn()).resolves.toBe(false)
  })
})

describe('shortcutDesk', () => {
  it('registers a shortcut through main', async () => {
    const api = recordingApi({ quickLookSetShortcut: answering({ ok: true }) })
    await expect(shortcutDesk.register('Alt+Space')).resolves.toEqual({ ok: true })
    expect(api.callsTo('quickLookSetShortcut')).toEqual([['Alt+Space']])
  })

  it('reads a refusal with its reason, and one without', async () => {
    recordingApi({ quickLookSetShortcut: answering({ ok: false, error: 'taken' }) })
    await expect(shortcutDesk.register('Alt+Space')).resolves.toEqual({ ok: false, error: 'taken' })
    recordingApi({ quickLookSetShortcut: answering({}) })
    await expect(shortcutDesk.register('Alt+Space')).resolves.toEqual({ ok: false })
  })

  it('tells main while a shortcut is being captured', () => {
    const api = recordingApi({ quickLookCapturingShortcut: answering(undefined) })
    shortcutDesk.silence(true)
    expect(api.callsTo('quickLookCapturingShortcut')).toEqual([[true]])
  })
})
