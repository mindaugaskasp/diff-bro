import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import {
  type LegacyClipboardApi,
  legacyClipboardApi
} from '../../../../src/App/WindowApi/Clipboard/legacyClipboardApi'

type Sent = [name: string, request: unknown]

function apiOver(answer: () => Promise<unknown>): { api: LegacyClipboardApi; sent: Sent[] } {
  const sent: Sent[] = []
  const modules = composePreload((name, request) => {
    sent.push([name, request])
    return answer()
  })
  return { api: legacyClipboardApi(modules), sent }
}

const answering = (answer: unknown): ReturnType<typeof apiOver> =>
  apiOver(() => Promise.resolve(answer))
const refusing = (): ReturnType<typeof apiOver> =>
  apiOver(() => Promise.reject(new Error('bad-request: clipboard')))

describe('legacyClipboardApi', () => {
  it('answers a refused request, and never rejects', async () => {
    await expect(refusing().api.copyText('x')).resolves.toEqual({ ok: false })
    await expect(refusing().api.copyAsFile('a.txt', 'x')).resolves.toEqual({
      error: 'bad-request'
    })
  })

  it('sends each call as one request object', async () => {
    const { api, sent } = answering({ ok: true, value: { name: 'a.txt' } })
    await api.copyText('x')
    await api.readText()
    await api.copyAsFile('a.txt', 'body')
    await api.canCopyAsFile()
    expect(sent).toEqual([
      ['clipboard:write', { text: 'x' }],
      ['clipboard:read', {}],
      ['clipboard:writeFile', { name: 'a.txt', content: 'body' }],
      ['clipboard:canWriteFile', {}]
    ])
  })

  it('answers in the shapes the legacy renderer reads', async () => {
    await expect(answering({ ok: true, value: null }).api.copyText('x')).resolves.toEqual({
      ok: true
    })
    await expect(answering({ ok: false, error: 'too-large' }).api.copyText('x')).resolves.toEqual({
      ok: false
    })
    await expect(answering({ ok: true, value: 'pasted' }).api.readText()).resolves.toBe('pasted')
    await expect(answering({ ok: false, error: 'unreadable' }).api.readText()).resolves.toBe('')
    await expect(
      answering({ ok: true, value: { name: 'a.txt' } }).api.copyAsFile('a.txt', 'x')
    ).resolves.toEqual({ ok: true, name: 'a.txt' })
    await expect(
      answering({ ok: false, error: 'unsupported' }).api.copyAsFile('a.txt', 'x')
    ).resolves.toEqual({ error: 'unsupported' })
    await expect(answering({ ok: true, value: true }).api.canCopyAsFile()).resolves.toBe(true)
    await expect(answering({ ok: true, value: false }).api.canCopyAsFile()).resolves.toBe(false)
  })
})
