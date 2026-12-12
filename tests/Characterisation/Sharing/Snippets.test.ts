import { describe, expect, it } from 'vitest'
import {
  SNIPPET_FORMAT,
  SNIPPET_LIMITS,
  type SnippetFile,
  bundleRefusal,
  openedSnippets,
  sealedSnippets
} from './bundleSubject'
import { newIdentity, trustedOf } from './sealingSubject'
import { flippedBit } from './wire'

const alice = newIdentity()
const mallory = newIdentity()
const aliceKey = trustedOf(alice, 'Alice')
const PASSPHRASE = 'correct horse battery'
const bundle = {
  tags: { ops: { color: '#aabbcc' }, plain: {} },
  snippets: [
    {
      name: 'Restart api',
      content: 'kubectl rollout restart deploy/api',
      language: 'shell',
      tags: ['ops']
    },
    { name: 'Query', content: 'select 1' }
  ]
}
const snippet = { name: 'one', content: 'x' }
const LIMITS = SNIPPET_LIMITS
const sealing = sealedSnippets(bundle, PASSPHRASE, alice)

describe('a snippet file that must not open', () => {
  it('does not open under another passphrase', async () => {
    expect(await openedSnippets(await sealing, 'correct horse batterz')).toEqual({
      refusal: 'wrong-passphrase'
    })
    expect(await openedSnippets(await sealing, '')).toEqual({ refusal: 'wrong-passphrase' })
  })

  it.each(['ciphertext', 'iv', 'tag', 'salt'] as const)(
    'does not open with its %s changed',
    async (field) => {
      const file = await sealing
      const edited = { ...file, [field]: flippedBit(file[field]) }
      expect(await openedSnippets(edited, PASSPHRASE)).toEqual({ refusal: 'wrong-passphrase' })
    }
  )

  it('does not open at a cost other than the one its key was derived at', async () => {
    const edited = { ...(await sealing), kdf: { N: 2 ** 14, r: 8, p: 1 } }
    expect(await openedSnippets(edited, PASSPHRASE)).toEqual({ refusal: 'wrong-passphrase' })
  })

  it.each([
    ['no recorded cost', { kdf: undefined }],
    ['a cost out of bounds', { kdf: { N: 2 ** 30, r: 8, p: 1 } }],
    ['a cost that is not one', { kdf: 'scrypt' }],
    ['another format', { format: 'diffbro-snippets/2' }],
    ['no format', { format: undefined }],
    ['no salt', { salt: undefined }],
    ['a nonce that is not text', { iv: 7 }],
    ['no tag', { tag: null }],
    ['no ciphertext', { ciphertext: undefined }]
  ])('is not a snippet file with %s, before anything is derived', async (_what, change) => {
    expect(await openedSnippets({ ...(await sealing), ...change }, PASSPHRASE)).toEqual({
      refusal: 'not-a-snippet-file'
    })
  })

  it.each([null, undefined, 'text', 7, [], {}])(
    'is not a snippet file when it is %j',
    async (file) => {
      expect(await openedSnippets(file, PASSPHRASE)).toEqual({ refusal: 'not-a-snippet-file' })
    }
  )
})

// A file made by someone who knows the passphrase: sealed with the app's own
// function around a bundle of their choosing, by an identity of their choosing.
describe('a snippet file from a sender who is not honest', () => {
  it('is refused when its bundle is not one, right passphrase or not', async () => {
    const hostile = await sealedSnippets(
      { snippets: [{ name: 7, content: 'x' }] },
      PASSPHRASE,
      mallory
    )
    expect(await openedSnippets(hostile, PASSPHRASE)).toEqual({ refusal: 'malformed' })
  })

  it('is refused when its bundle is over the caps', async () => {
    const big = {
      snippets: [{ name: 'big', content: 'x'.repeat((LIMITS['contentBytes'] ?? 0) + 1) }]
    }
    expect(
      await openedSnippets(await sealedSnippets(big, PASSPHRASE, mallory), PASSPHRASE)
    ).toEqual({
      refusal: 'too-large'
    })
  })

  it('is refused when what it holds is not a bundle at all', async () => {
    expect(
      await openedSnippets(await sealedSnippets('text', PASSPHRASE, mallory), PASSPHRASE)
    ).toEqual({
      refusal: 'malformed'
    })
  })

  it('names no trusted signer for a bundle signed by a key that is not trusted', async () => {
    const theirs = await sealedSnippets(bundle, PASSPHRASE, mallory)
    expect(await openedSnippets(theirs, PASSPHRASE, [aliceKey])).toEqual({ bundle, signer: null })
  })

  it('names no trusted signer for a bundle that only claims a trusted key’s fingerprint', async () => {
    const claiming = {
      priv: mallory.priv,
      pub: { ...mallory.pub, fingerprint: alice.pub.fingerprint }
    }
    const theirs = await sealedSnippets(bundle, PASSPHRASE, claiming)
    expect(await openedSnippets(theirs, PASSPHRASE, [aliceKey])).toEqual({ bundle, signer: null })
  })

  it('is refused when it carries a trusted key beside a signature that key did not make', async () => {
    const claiming = { priv: mallory.priv, pub: { ...mallory.pub, sign: alice.pub.sign } }
    const theirs = await sealedSnippets(bundle, PASSPHRASE, claiming)
    expect(await openedSnippets(theirs, PASSPHRASE, [aliceKey])).toEqual({
      refusal: 'bad-signature'
    })
  })

  it('is refused when the key it carries is not a key', async () => {
    const broken = { priv: mallory.priv, pub: { ...mallory.pub, sign: 'not a key' } }
    const theirs = await sealedSnippets(bundle, PASSPHRASE, broken)
    expect(await openedSnippets(theirs, PASSPHRASE)).toEqual({ refusal: 'bad-signature' })
  })
})

describe('sealing and opening snippets', () => {
  it('gives back the bundle, and the signer when their key is trusted', async () => {
    expect(await openedSnippets(await sealing, PASSPHRASE, [aliceKey])).toEqual({
      bundle,
      signer: alice.pub.fingerprint
    })
  })

  it('names no signer when no trust store is given, or one that is not a list', async () => {
    expect(await openedSnippets(await sealing, PASSPHRASE)).toEqual({ bundle, signer: null })
    expect(await openedSnippets(await sealing, PASSPHRASE, null)).toEqual({ bundle, signer: null })
    expect(await openedSnippets(await sealing, PASSPHRASE, 'trusted')).toEqual({
      bundle,
      signer: null
    })
  })

  it('records the format, the pinned cost and nothing of the snippets', async () => {
    const file: SnippetFile = await sealing
    expect(Object.keys(file).toSorted()).toEqual([
      'ciphertext',
      'format',
      'iv',
      'kdf',
      'salt',
      'tag'
    ])
    expect(file.format).toBe(SNIPPET_FORMAT)
    expect(SNIPPET_FORMAT).toBe('diffbro-snippets/1')
    expect(file.kdf).toEqual({ N: 2 ** 17, r: 8, p: 1 })
    const text = JSON.stringify(file)
    expect(text).not.toContain('kubectl')
    expect(text).not.toContain(alice.pub.fingerprint)
    expect(Buffer.from(file.salt, 'base64')).toHaveLength(16)
    expect(Buffer.from(file.iv, 'base64')).toHaveLength(12)
  })

  it('is sealed afresh each time', async () => {
    const [first, second] = [await sealing, await sealedSnippets(bundle, PASSPHRASE, alice)]
    expect(second.salt).not.toBe(first.salt)
    expect(second.iv).not.toBe(first.iv)
    expect(second.ciphertext).not.toBe(first.ciphertext)
  })

  it('takes no notice of anything else beside the file’s own fields', async () => {
    const file = await sealing
    expect(await openedSnippets({ ...file, extra: 'ignored' }, PASSPHRASE)).toEqual({
      bundle,
      signer: null
    })
  })
})

const bytesOver = (limit: string): string => 'x'.repeat((LIMITS[limit] ?? 0) + 1)
const bytesWithin = (limit: string): string => 'x'.repeat(LIMITS[limit] ?? 0)
const snippetSized = (content: string): object => ({ name: 'one', content })

describe('a snippet bundle', () => {
  it('is well formed with a name and content each, and optional language, tags and registry', () => {
    expect(bundleRefusal(bundle)).toBeNull()
    expect(bundleRefusal({ snippets: [] })).toBeNull()
    expect(bundleRefusal({ snippets: [snippet], tags: null })).toBeNull()
    expect(bundleRefusal({ snippets: [{ ...snippet, language: null, tags: null }] })).toBeNull()
    expect(
      bundleRefusal({ snippets: [snippet], tags: { ops: null, dev: { color: null } } })
    ).toBeNull()
  })

  it.each([
    ['nothing', null],
    ['text', 'bundle'],
    ['a list', [snippet]],
    ['a bundle with no snippets', {}],
    ['snippets that are not a list', { snippets: { one: snippet } }],
    [
      'a bundle of categories, from before tags',
      { categories: [{ name: 'ops', snippets: [snippet] }] }
    ],
    ['a snippet that is not a record', { snippets: [null] }],
    ['a snippet that is text', { snippets: ['x'] }],
    ['a name that is not text', { snippets: [{ name: 7, content: 'x' }] }],
    ['no name', { snippets: [{ content: 'x' }] }],
    ['content that is not text', { snippets: [{ name: 'one', content: ['x'] }] }],
    ['no content', { snippets: [{ name: 'one' }] }],
    ['a language that is not text', { snippets: [{ ...snippet, language: 7 }] }],
    ['tags that are not a list', { snippets: [{ ...snippet, tags: 'ops' }] }],
    ['a tag that is not text', { snippets: [{ ...snippet, tags: ['ops', 7] }] }],
    ['a registry that is not a record', { snippets: [snippet], tags: 'ops' }],
    ['a registry entry that is not a record', { snippets: [snippet], tags: { ops: 'red' } }],
    ['a colour that is not text', { snippets: [snippet], tags: { ops: { color: 7 } } }]
  ])('is malformed as %s', (_what, given) => {
    expect(bundleRefusal(given)).toBe('malformed')
  })

  it('holds a name, a language, a tag and a colour each to a length', () => {
    expect(bundleRefusal({ snippets: [{ ...snippet, name: bytesWithin('nameBytes') }] })).toBeNull()
    expect(bundleRefusal({ snippets: [{ ...snippet, name: bytesOver('nameBytes') }] })).toBe(
      'malformed'
    )
    expect(
      bundleRefusal({ snippets: [{ ...snippet, language: bytesWithin('languageBytes') }] })
    ).toBeNull()
    expect(
      bundleRefusal({ snippets: [{ ...snippet, language: bytesOver('languageBytes') }] })
    ).toBe('malformed')
    expect(bundleRefusal({ snippets: [{ ...snippet, tags: [bytesOver('tagBytes')] }] })).toBe(
      'malformed'
    )
    expect(bundleRefusal({ snippets: [snippet], tags: { [bytesOver('tagBytes')]: {} } })).toBe(
      'malformed'
    )
    expect(
      bundleRefusal({ snippets: [snippet], tags: { ops: { color: bytesWithin('colorBytes') } } })
    ).toBeNull()
    expect(
      bundleRefusal({ snippets: [snippet], tags: { ops: { color: bytesOver('colorBytes') } } })
    ).toBe('malformed')
  })

  it('counts a length in bytes, not characters', () => {
    const name = 'ž'.repeat((LIMITS['nameBytes'] ?? 0) / 2)
    expect(bundleRefusal({ snippets: [{ ...snippet, name }] })).toBeNull()
    expect(bundleRefusal({ snippets: [{ ...snippet, name: `${name}ž` }] })).toBe('malformed')
  })

  it('is too large over any of its caps, and well formed at each of them', () => {
    const caps = {
      ...LIMITS,
      snippets: 2,
      tagsPerSnippet: 2,
      totalTags: 2,
      contentBytes: 4,
      totalContentBytes: 6
    }
    expect(bundleRefusal({ snippets: [snippet, snippet] }, caps)).toBeNull()
    expect(bundleRefusal({ snippets: [snippet, snippet, snippet] }, caps)).toBe('too-large')
    expect(bundleRefusal({ snippets: [{ ...snippet, tags: ['a', 'b'] }] }, caps)).toBeNull()
    expect(bundleRefusal({ snippets: [{ ...snippet, tags: ['a', 'b', 'c'] }] }, caps)).toBe(
      'too-large'
    )
    expect(bundleRefusal({ snippets: [snippet], tags: { a: {}, b: {} } }, caps)).toBeNull()
    expect(bundleRefusal({ snippets: [snippet], tags: { a: {}, b: {}, c: {} } }, caps)).toBe(
      'too-large'
    )
    expect(bundleRefusal({ snippets: [snippetSized('xxxx')] }, caps)).toBeNull()
    expect(bundleRefusal({ snippets: [snippetSized('xxxxx')] }, caps)).toBe('too-large')
    expect(bundleRefusal({ snippets: [snippetSized('xxx'), snippetSized('xxx')] }, caps)).toBeNull()
    expect(bundleRefusal({ snippets: [snippetSized('xxxx'), snippetSized('xxx')] }, caps)).toBe(
      'too-large'
    )
  })

  it('is capped at five thousand snippets, five tags each and three megabytes in all', () => {
    expect(SNIPPET_LIMITS).toEqual({
      snippets: 5000,
      tagsPerSnippet: 5,
      totalTags: 500,
      tagBytes: 64,
      colorBytes: 16,
      nameBytes: 512,
      languageBytes: 64,
      contentBytes: 512 * 1024,
      totalContentBytes: 3 * 1024 * 1024
    })
  })
})
