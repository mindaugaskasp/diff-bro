import { describe, expect, it } from 'vitest'
import { hashText } from '../../../../src/App/RendererProcess/TextTools/hashText'
import { recordingApi } from '../recordingApi'

const DIGESTS = { md5: 'a', sha1: 'b', sha256: 'c', sha512: 'd', crc32: 'e' }

describe('hashText', () => {
  it('asks main for the digests of the text', async () => {
    const api = recordingApi({
      hashText: async () => Promise.resolve({ ok: true, value: DIGESTS })
    })
    await expect(hashText({ text: 'abc' })).resolves.toEqual({ ok: true, value: DIGESTS })
    expect(api.callsTo('hashText')).toEqual([[{ text: 'abc' }]])
  })
})
