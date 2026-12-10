import { describe, expect, it } from 'vitest'
import { textToolsRoutes } from '../../../../src/Modules/TextTools/index'
import { hashTextRoute } from '../../../../src/Modules/TextTools/Infrastructure/hashTextRoute'

const digestsOf = (
  text: string
): Record<'md5' | 'sha1' | 'sha256' | 'sha512' | 'crc32', string> => ({
  md5: `md5 of ${text}`,
  sha1: 'b',
  sha256: 'c',
  sha512: 'd',
  crc32: 'e'
})

describe('hashTextRoute', () => {
  it('refuses a malformed request before the hashing port is called', async () => {
    const hashed: string[] = []
    const entry = hashTextRoute((text) => {
      hashed.push(text)
      return digestsOf(text)
    })
    await expect(entry.answer({ text: 42 })).rejects.toThrow()
    expect(hashed).toEqual([])
  })

  it('answers with what the hashing port returned, as a success', async () => {
    await expect(hashTextRoute(digestsOf).answer({ text: 'abc' })).resolves.toEqual({
      ok: true,
      value: digestsOf('abc')
    })
  })

  it('is the module’s one route', () => {
    const routes = textToolsRoutes({ hashText: digestsOf })
    expect(routes.map((entry) => entry.channel.name)).toEqual(['hash:text'])
  })
})
