// Files written by the release before the conversion. They must open after
// it, byte for byte as they are; nothing here writes into tests/data.
import { cpSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { derivedKey, diffBinding, goldenFiles, openText, snippetBinding } from './cryptSubject'
import { proposalAt, proposalsIn } from './inboxSubject'
import { newFolder, openVault, removeFolder, resetKeychain } from './keySubject'

const golden = goldenFiles()
const { diff, snippet, key, keyText, derived, proposal: kept } = golden
const GOLDEN = golden.folder
const diffBox = diff.box
const snippetBox = snippet.box
const diffBound = diffBinding(diff.id, diff.createdAt, diff.expiresAt, diff.from)
const snippetBound = snippetBinding(snippet.id, snippet.aadSalt, snippet.createdAt)
const world = { folder: '' }

beforeEach(() => {
  world.folder = newFolder()
  resetKeychain()
})
afterEach(() => {
  removeFolder(world.folder)
})

describe('files the release before the conversion wrote', () => {
  it('are a plain key file of thirty-two bytes, two entries, a proposal and two derived keys', () => {
    expect(keyText.startsWith('plain:')).toBe(true)
    expect(key).toHaveLength(32)
    expect(readdirSync(join(GOLDEN, 'inbox'))).toEqual([`${kept.id}.json`])
    expect(derived).toHaveLength(2)
  })

  it('open a saved diff under the key and what it was bound to', () => {
    expect(openText(key, diffBox, diffBound)).toBe(diff.plaintext)
    expect(JSON.parse(diff.plaintext)).toMatchObject({ pasteRight: 'alpha\ngamma — žalia 🌿\n' })
  })

  it('open a snippet under the key and what it was bound to', () => {
    expect(openText(key, snippetBox, snippetBound)).toBe(snippet.plaintext)
  })

  it.each([
    ['its id', diffBinding(`${diff.id}x`, diff.createdAt, diff.expiresAt, diff.from)],
    ['when it was made', diffBinding(diff.id, diff.createdAt + 1, diff.expiresAt, diff.from)],
    ['when it expires', diffBinding(diff.id, diff.createdAt, diff.expiresAt + 1, diff.from)],
    ['no expiry', diffBinding(diff.id, diff.createdAt, null, diff.from)],
    ['who sent it', diffBinding(diff.id, diff.createdAt, diff.expiresAt, 'Ben')],
    ['no sender', diffBinding(diff.id, diff.createdAt, diff.expiresAt)]
  ])('do not open the saved diff once %s is changed', (_what, bound) => {
    expect(openText(key, diffBox, bound)).toBeNull()
  })

  it.each([
    ['its id', snippetBinding(`${snippet.id}x`, snippet.aadSalt, snippet.createdAt)],
    ['its salt', snippetBinding(snippet.id, `${snippet.aadSalt}x`, snippet.createdAt)],
    ['when it was made', snippetBinding(snippet.id, snippet.aadSalt, snippet.createdAt + 1)]
  ])('do not open the snippet once %s is changed', (_what, bound) => {
    expect(openText(key, snippetBox, bound)).toBeNull()
  })

  it('do not open one entry as the other', () => {
    expect(openText(key, diffBox, snippetBound)).toBeNull()
    expect(openText(key, snippetBox, diffBound)).toBeNull()
    expect(openText(key, { ...diffBox, ciphertext: snippetBox.ciphertext }, diffBound)).toBeNull()
  })

  it('open through the channels of an app started over the key file', async () => {
    cpSync(join(GOLDEN, 'vault.key'), join(world.folder, 'vault.key'))
    const vault = await openVault(world.folder)
    vault.keychain.isAvailable = false
    const read = await vault.key()
    expect('refusal' in read ? '' : Buffer.from(read).toString('hex')).toBe(
      Buffer.from(key).toString('hex')
    )
    expect(await vault.open(diffBox, diffBound)).toBe(diff.plaintext)
    expect(await vault.open(snippetBox, snippetBound)).toBe(snippet.plaintext)
    expect(readFileSync(join(world.folder, 'vault.key'), 'utf8')).toBe(keyText)
  })

  it('read the proposal back from the inbox, and list it', () => {
    const inbox = join(world.folder, 'inbox')
    cpSync(join(GOLDEN, 'inbox'), inbox, { recursive: true })
    const now = kept.createdAt + 1
    const expected = { id: kept.id, kind: kept.kind, createdAt: kept.createdAt, body: kept.body }
    expect(proposalAt(inbox, key, kept.id, now)).toMatchObject(expected)
    expect(proposalsIn(inbox, key, now)).toMatchObject([expected])
    expect(proposalAt(inbox, Buffer.alloc(32, 1), kept.id, now)).toBeNull()
  })

  it.each(derived)('derive the key recorded for a cost of N = $cost.N', async (recorded) => {
    const bytes = await derivedKey(
      recorded.passphrase,
      Buffer.from(recorded.salt, 'hex'),
      recorded.cost
    )
    expect(Buffer.from(bytes).toString('hex')).toBe(recorded.key)
  })
})
