import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import {
  type LegacyAppMenuApi,
  legacyAppMenuApi
} from '../../../../src/App/WindowApi/AppMenu/legacyAppMenuApi'

type Sent = [name: string, request: unknown]

interface Over {
  readonly api: LegacyAppMenuApi
  readonly sent: Sent[]
  readonly waited: Sent[]
}

function apiOver(answer: unknown, version: unknown = { ok: true, value: '1.2.3' }): Over {
  const sent: Sent[] = []
  const waited: Sent[] = []
  const modules = composePreload(async (name, request) => {
    sent.push([name, request])
    return Promise.resolve(answer)
  })
  const api = legacyAppMenuApi(modules, (name, request) => {
    waited.push([name, request])
    return version
  })
  return { api, sent, waited }
}

describe('legacyAppMenuApi', () => {
  it('asks the version once, while the window waits', () => {
    const { api, waited } = apiOver({ ok: true, value: null })
    expect(api.appVersion).toBe('1.2.3')
    expect(waited).toEqual([['app:version', {}]])
  })

  it('reads no version from an answer that carries none', () => {
    for (const version of [null, 'x', { ok: true, value: 5 }]) {
      expect(apiOver({ ok: true, value: null }, version).api.appVersion).toBe('')
    }
  })

  it('sends a title only, never a URL, and the language as it came', async () => {
    const { api, sent } = apiOver({ ok: true, value: 'canceled' })
    await expect(api.reportIssue('boom')).resolves.toBeUndefined()
    await api.setLocale('en-XA')
    await api.toggleDevTools()
    await api.quit()
    expect(sent).toEqual([
      ['app:reportIssue', { title: 'boom' }],
      ['app:setLocale', 'en-XA'],
      ['app:toggleDevTools', {}],
      ['app:quit', {}]
    ])
  })

  it('says what the window shows, for the native View rows', async () => {
    const { api, sent } = apiOver({ ok: true, value: null })
    const view = { isSidebarHidden: true, isDarkGround: false }
    await expect(api.noteMenuView(view)).resolves.toBeUndefined()
    expect(sent).toEqual([['app:noteMenuView', view]])
  })

  // A build that cannot say is taken as packaged: dev-only rows stay hidden.
  it('answers whether the build is packaged, and yes when it cannot be told', async () => {
    await expect(apiOver({ ok: true, value: false }).api.isPackaged()).resolves.toBe(false)
    await expect(apiOver({ ok: false, error: 'refused' }).api.isPackaged()).resolves.toBe(true)
  })
})
