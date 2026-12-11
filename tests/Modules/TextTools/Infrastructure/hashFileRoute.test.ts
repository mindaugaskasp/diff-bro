import { describe, expect, it } from 'vitest'
import {
  type ChecksumPorts,
  hashFileRoute
} from '../../../../src/Modules/TextTools/Infrastructure/hashFileRoute'

const DIGESTS = { md5: 'a', sha1: 'b', sha256: 'c', sha512: 'd', crc32: 'e' }

function ports(picked: string | null, changes: Partial<ChecksumPorts> = {}): ChecksumPorts {
  return {
    pickChecksumFile: () => Promise.resolve(picked),
    fileSize: () => Promise.resolve(42),
    hashFile: () => Promise.resolve(DIGESTS),
    ...changes
  }
}

describe('hashFileRoute', () => {
  it('answers a cancelled picker with nothing, and reads no file', async () => {
    const read: string[] = []
    const entry = hashFileRoute(
      ports(null, {
        fileSize: (path) => {
          read.push(path)
          return Promise.resolve(0)
        }
      })
    )
    await expect(entry.answer({})).resolves.toEqual({ ok: true, value: null })
    expect(read).toEqual([])
  })

  it('names the picked file by its last segment, with its size and digests', async () => {
    await expect(hashFileRoute(ports('/some/dir/notes.txt')).answer({})).resolves.toEqual({
      ok: true,
      value: { name: 'notes.txt', size: 42, digests: DIGESTS }
    })
  })

  it('hashes the path the picker gave, and no path a request names', async () => {
    const hashed: string[] = []
    const entry = hashFileRoute(
      ports('/picked', {
        hashFile: (path) => {
          hashed.push(path)
          return Promise.resolve(DIGESTS)
        }
      })
    )
    await entry.answer({ path: '/etc/passwd' })
    expect(hashed).toEqual(['/picked'])
  })

  it('answers a file it could not read with the file system’s message', async () => {
    const unreadable = ports('/gone', { fileSize: () => Promise.reject(new Error('ENOENT: gone')) })
    await expect(hashFileRoute(unreadable).answer({})).resolves.toEqual({
      ok: false,
      error: 'ENOENT: gone'
    })
    const unhashable = ports('/dir', { hashFile: () => Promise.reject(new Error('EISDIR')) })
    await expect(hashFileRoute(unhashable).answer({})).resolves.toEqual({
      ok: false,
      error: 'EISDIR'
    })
  })
})
