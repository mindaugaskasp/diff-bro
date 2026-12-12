// Files written by the release before the conversion. They must open after
// it, byte for byte as they are; nothing here writes into tests/data.
import { describe, expect, it } from 'vitest'
import { openedSnippets } from './bundleSubject'
import { parsedKeyText } from './keysSubject'
import {
  KEY_FORMAT,
  goldenFiles,
  isRotationValid,
  openedBy,
  openedByAny,
  shareFilename,
  trustedOf
} from './sealingSubject'

const golden = goldenFiles()
const { ana, ben, cy: cyrus, benNext } = golden.identities
const { share, entry, rotation } = golden
const anaKey = trustedOf(ana, 'Ana')
const WEEK_MS = 7 * 24 * 3_600_000
const WHILE_LIVE = entry.createdAt + 1

describe('files the release before the conversion wrote', () => {
  it('read a key file as the key, its fingerprint recomputed, and the name inside it', () => {
    expect(parsedKeyText(golden.anaKeyText)).toEqual({
      key: { format: KEY_FORMAT, sign: ana.pub.sign, box: ana.pub.box },
      fp: ana.pub.fingerprint,
      defaultLabel: 'Ana'
    })
  })

  it('read a rotated key file with the record it carries, which both keys signed', () => {
    const parsed = parsedKeyText(golden.rotatedKeyText)
    expect(parsed.fp).toBe(benNext.pub.fingerprint)
    expect(parsed.defaultLabel).toBe('Ben')
    expect(parsed.key).toMatchObject({ rotation })
    expect(isRotationValid(rotation, ben.pub.sign, benNext.pub)).toBe(true)
    expect(isRotationValid(rotation, ana.pub.sign, benNext.pub)).toBe(false)
    expect(isRotationValid(rotation, ben.pub.sign, cyrus.pub)).toBe(false)
  })

  it('open a sealed diff for each of the two it was sealed for', () => {
    const opened = { entry, from: 'Ana', signer: ana.pub.fingerprint }
    expect(openedBy(share, ben, [anaKey], WHILE_LIVE)).toEqual(opened)
    expect(openedBy(share, cyrus, [anaKey], WHILE_LIVE)).toEqual(opened)
    expect(openedByAny(share, [benNext, ben], [anaKey], WHILE_LIVE)).toEqual(opened)
  })

  it('carry the sealed diff under the one name its ciphertext gives', () => {
    expect(shareFilename(share)).toBe(golden.shareName)
    expect(share.to).toEqual([ben.pub.fingerprint, cyrus.pub.fingerprint].toSorted())
  })

  it('do not open the sealed diff for anyone else, or from an untrusted sender', () => {
    expect(openedBy(share, ana, [anaKey], WHILE_LIVE)).toEqual({ refusal: 'not-for-you' })
    expect(openedBy(share, benNext, [anaKey], WHILE_LIVE)).toEqual({ refusal: 'not-for-you' })
    expect(openedBy(share, ben, [trustedOf(cyrus, 'Cy')], WHILE_LIVE)).toEqual({
      refusal: 'unknown-signer',
      signer: ana.pub.fingerprint
    })
  })

  it('do not open the sealed diff once its week is over, or with its recipients edited', () => {
    expect(entry.expiresAt - entry.createdAt).toBe(WEEK_MS)
    expect(openedBy(share, ben, [anaKey], entry.expiresAt - 1).entry).toEqual(entry)
    expect(openedBy(share, ben, [anaKey], entry.expiresAt)).toEqual({
      refusal: 'expired',
      from: 'Ana'
    })
    const edited = { ...share, to: [ben.pub.fingerprint] }
    expect(openedBy(edited, ben, [anaKey], WHILE_LIVE)).toEqual({ refusal: 'tampered' })
  })

  it('open the snippet file under its passphrase, signed by a key that can be trusted', async () => {
    const { snippetFile, passphrase, bundle } = golden
    expect(await openedSnippets(snippetFile, passphrase, [anaKey])).toEqual({
      bundle,
      signer: ana.pub.fingerprint
    })
    expect(await openedSnippets(snippetFile, passphrase, [])).toEqual({ bundle, signer: null })
    expect(await openedSnippets(snippetFile, `${passphrase}.`)).toEqual({
      refusal: 'wrong-passphrase'
    })
  })
})
