import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import {
  type LegacyQuickLookApi,
  legacyQuickLookApi
} from '../../../../src/App/WindowApi/QuickLook/legacyQuickLookApi'

type Sent = [name: string, request: unknown]

function answering(answer: unknown): { api: LegacyQuickLookApi; sent: Sent[] } {
  const sent: Sent[] = []
  const modules = composePreload(async (name, request) => {
    sent.push([name, request])
    return Promise.resolve(answer)
  })
  return { api: legacyQuickLookApi(modules), sent }
}

describe('legacyQuickLookApi', () => {
  it('toggles, hides and hands a chosen row on as it came', async () => {
    const { api, sent } = answering({ ok: true, value: null })
    await expect(api.quickLookToggle()).resolves.toBeUndefined()
    await expect(api.quickLookHide()).resolves.toBeUndefined()
    await expect(api.quickLookOpen({ kind: 'snippet', id: 's1' })).resolves.toBeUndefined()
    expect(sent).toEqual([
      ['quicklook:toggle', {}],
      ['quicklook:hide', {}],
      ['quicklook:open', { kind: 'snippet', id: 's1' }]
    ])
  })

  it('tells main the card size and whether the pointer is over the card', async () => {
    const { api, sent } = answering({ ok: true, value: null })
    await expect(api.quickLookFit({ width: 640, height: 70 })).resolves.toBeUndefined()
    await expect(api.quickLookPointer({ isOverCard: true })).resolves.toBeUndefined()
    expect(sent).toEqual([
      ['quicklook:fit', { width: 640, height: 70 }],
      ['quicklook:pointer', { isOverCard: true }]
    ])
  })

  it('answers a new binding in the shape the shortcut setting reads', async () => {
    const bound = answering({ ok: true, value: null })
    await expect(bound.api.quickLookSetShortcut('Alt+K')).resolves.toEqual({ ok: true })
    expect(bound.sent).toEqual([['quicklook:setShortcut', 'Alt+K']])
    const taken = answering({ ok: false, error: 'unavailable' })
    await expect(taken.api.quickLookSetShortcut('Alt+K')).resolves.toEqual({
      ok: false,
      error: 'unavailable'
    })
  })
})
