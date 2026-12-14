import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { sharingMail } from '../../../../src/App/RendererProcess/Sharing/sharingMail'
import { recordingApi } from '../recordingApi'

const answering = (answer: object) => async (): Promise<object> => Promise.resolve(answer)
const isCopyKept = async (): Promise<boolean> => Promise.resolve(true)

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

describe('sharingMail.emailKey', () => {
  it('hands main the key label and whether to reveal the file', async () => {
    const api = recordingApi({ emailKey: answering({ ok: true }) })
    await expect(sharingMail.emailKey('Mine', true)).resolves.toEqual({ kind: 'opened' })
    await sharingMail.emailKey(null, false)
    expect(api.callsTo('emailKey')).toEqual([
      [{ label: 'Mine', reveal: true }],
      [{ label: undefined, reveal: false }]
    ])
  })

  it('reads a refusal by its code, and a closed dialog as closed', async () => {
    recordingApi({ emailKey: answering({ error: 'no-key' }) })
    await expect(sharingMail.emailKey('Mine', true)).resolves.toEqual({
      kind: 'refused',
      code: 'no-key'
    })
    recordingApi({ emailKey: answering({ canceled: true }) })
    await expect(sharingMail.emailKey('Mine', true)).resolves.toEqual({ kind: 'closed' })
  })
})

describe('sharingMail.compose', () => {
  it('opens the compose dialog with a copy of who it goes to', () => {
    const ada = { fingerprint: 'fp-1', label: 'Ada', email: 'ada@example.com' }
    const composed = sharingMail.compose({
      entry: {},
      recipientFps: ['fp-1'],
      to: [ada],
      onSealed: isCopyKept
    })
    expect([composed, sharingMail.shouldReveal()]).toEqual(['opened', true])
  })
})
