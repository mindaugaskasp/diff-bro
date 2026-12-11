import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { hashFile, hashNoFile, pickerRequests } from './mainSubject'

const folder = mkdtempSync(join(tmpdir(), 'diffbro-checksum-'))
afterAll(() => {
  rmSync(folder, { recursive: true, force: true })
})

function fileOf(name: string, content: string | Uint8Array): string {
  const path = join(folder, name)
  writeFileSync(path, content)
  return path
}

const ABC = {
  md5: '900150983cd24fb0d6963f7d28e17f72',
  sha1: 'a9993e364706816aba3e25717850c26c9cd0d89d',
  sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  sha512:
    'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
  crc32: '352441c2'
}

describe('the checksum of a picked file', () => {
  it('is nothing when the picker is cancelled', async () => {
    expect(await hashFile(null)).toEqual({ kind: 'canceled' })
    expect(await hashNoFile()).toEqual({ kind: 'canceled' })
  })

  it('fails on a file that cannot be read', async () => {
    expect(await hashFile(join(folder, 'missing.bin'))).toEqual({ kind: 'failed' })
    expect(await hashFile(folder)).toEqual({ kind: 'failed' })
  })

  it('names the file, sizes it and digests it five ways', async () => {
    expect(await hashFile(fileOf('abc.txt', 'abc'))).toEqual({
      kind: 'hashed',
      name: 'abc.txt',
      size: 3,
      digests: ABC
    })
  })

  it('digests an empty file', async () => {
    expect(await hashFile(fileOf('empty', ''))).toEqual({
      kind: 'hashed',
      name: 'empty',
      size: 0,
      digests: {
        md5: 'd41d8cd98f00b204e9800998ecf8427e',
        sha1: 'da39a3ee5e6b4b0d3255bfef95601890afd80709',
        sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        sha512:
          'cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e',
        crc32: '00000000'
      }
    })
  })

  it('digests bytes, not text, and more than one chunk of them', async () => {
    const megabyte = new Uint8Array(1024 * 1024).fill(0xff)
    const hashed = await hashFile(fileOf('ones.bin', megabyte))
    expect(hashed).toMatchObject({ kind: 'hashed', name: 'ones.bin', size: 1024 * 1024 })
    expect(hashed.kind === 'hashed' && hashed.digests['crc32']).toBe('956bac74')
    expect(hashed.kind === 'hashed' && hashed.digests['md5']).toBe(
      '2fdd6851b32ae931637d4845c037b550'
    )
  })

  it('asks the picker for one file to open, under a title, and never for a path', async () => {
    await hashFile(null)
    expect(pickerRequests.at(-1)).toEqual({ title: 'Checksum a file', properties: ['openFile'] })
  })
})
