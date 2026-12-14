import { describe, expect, it } from 'vitest'
import { copyText } from '../../../../src/App/RendererProcess/Clipboard/copyText'
import { recordingApi } from '../recordingApi'

describe('copyText', () => {
  it('hands the text to main and answers what main answered', async () => {
    const api = recordingApi({ copyText: async () => Promise.resolve({ ok: true }) })
    await expect(copyText('copied')).resolves.toEqual({ ok: true })
    expect(api.callsTo('copyText')).toEqual([['copied']])
  })
})
