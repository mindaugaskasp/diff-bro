import { readFileSync, truncateSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ShareFilesGateway } from '../../../../../src/Modules/Sharing/Infrastructure/Sealing/ShareFilesGateway'
import { removeFolder, temporaryFolder } from '../temporaryFolder'

const MAX_FILE_BYTES = 64 * 1024 * 1024
const world = { folder: '' }
const pathOf = (name: string): string => join(world.folder, name)
const files = new ShareFilesGateway()

beforeEach(() => {
  world.folder = temporaryFolder()
})
afterEach(() => {
  removeFolder(world.folder)
})

describe('ShareFilesGateway', () => {
  it('reads the text and the JSON a file holds', async () => {
    writeFileSync(pathOf('a.diffbro'), '{"ciphertext":"c"}')
    expect(await files.textAt(pathOf('a.diffbro'))).toBe('{"ciphertext":"c"}')
    expect(await files.jsonAt(pathOf('a.diffbro'))).toEqual({ ciphertext: 'c' })
  })

  it('reads nothing from a file that is not there', async () => {
    expect(await files.textAt(pathOf('gone'))).toBeNull()
    expect(await files.jsonAt(pathOf('gone'))).toBeUndefined()
  })

  it('reads no JSON from a file that holds none, though null is JSON', async () => {
    writeFileSync(pathOf('prose'), 'hello')
    writeFileSync(pathOf('null'), 'null')
    expect(await files.jsonAt(pathOf('prose'))).toBeUndefined()
    expect(await files.jsonAt(pathOf('null'))).toBeNull()
  })

  it('reads a file at the size cap and refuses one a byte over, unparsed', async () => {
    writeFileSync(pathOf('big'), '')
    truncateSync(pathOf('big'), MAX_FILE_BYTES)
    expect(await files.textAt(pathOf('big'))).toHaveLength(MAX_FILE_BYTES)
    truncateSync(pathOf('big'), MAX_FILE_BYTES + 1)
    expect(await files.textAt(pathOf('big'))).toBeNull()
    expect(await files.jsonAt(pathOf('big'))).toBeUndefined()
  })

  it('keeps text where it is told', async () => {
    await files.keepText(pathOf('key.diffbrokey'), 'envelope')
    expect(readFileSync(pathOf('key.diffbrokey'), 'utf8')).toBe('envelope')
  })

  it('writes beside the path picked under the name it is given, and says where', async () => {
    const path = await files.keepBeside(pathOf('picked-name.diffbro'), 'forced.diffbro', 'sealed')
    expect(path).toBe(pathOf('forced.diffbro'))
    expect(readFileSync(path, 'utf8')).toBe('sealed')
    expect(await files.textAt(pathOf('picked-name.diffbro'))).toBeNull()
  })

  it('names a file by the last part of its path', () => {
    expect(files.nameOf(pathOf('a.diffbro'))).toBe('a.diffbro')
  })
})
