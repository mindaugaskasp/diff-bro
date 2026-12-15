import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useEmailStore } from '../../../../src/App/RendererProcess/Mail/useEmailStore'
import { recordingApi } from '../recordingApi'

const ADA = { fingerprint: 'fp-1', label: 'Ada', email: 'ada@example.com' }

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

describe('useEmailStore', () => {
  it('hands the sealed diff to main by fingerprint, never by address', async () => {
    const api = recordingApi()
    const email = useEmailStore()
    email.compose({ entry: { name: 'diff' }, recipientFps: ['fp-1'], to: [ADA] })
    await email.send('hello')
    expect(api.callsTo('mailHandoff')).toEqual([
      [
        {
          entry: { name: 'diff' },
          recipientFps: ['fp-1'],
          subjectTemplate: email.subjectTemplate,
          shouldReveal: true,
          note: 'hello'
        }
      ]
    ])
  })
})
