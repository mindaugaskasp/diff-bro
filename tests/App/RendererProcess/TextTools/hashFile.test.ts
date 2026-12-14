import { describe, expect, it } from 'vitest'
import { hashFile } from '../../../../src/App/RendererProcess/TextTools/hashFile'
import { recordingApi } from '../recordingApi'

describe('hashFile', () => {
  it('asks main to pick and hash a file, naming none', async () => {
    const api = recordingApi({ hashFile: async () => Promise.resolve({ ok: true, value: null }) })
    await expect(hashFile({})).resolves.toEqual({ ok: true, value: null })
    expect(api.callsTo('hashFile')).toEqual([[{}]])
  })
})
