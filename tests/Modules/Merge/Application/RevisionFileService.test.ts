import { describe, expect, it } from 'vitest'
import { RevisionFileService } from '../../../../src/Modules/Merge/Application/RevisionFileService'
import { ROOT, bytesOf, gitOver, newWorld } from './mergeWorld'

const SIDE = { revision: 'HEAD', relPath: 'src/a.txt' }

describe('RevisionFileService', () => {
  it('hands a file over loaded, named for its revision, read from the repository root', async () => {
    const world = newWorld()
    world.shown.set('HEAD:src/a.txt', bytesOf('at head\n'))
    const service = new RevisionFileService(gitOver(world))
    expect(await service.fileAt(SIDE, `${ROOT}/src`)).toEqual({
      file: { path: null, name: 'a.txt @ HEAD', content: 'at head\n' }
    })
    expect(world.ran.map((vector) => vector[0])).toEqual(['rev-parse', 'rev-parse', 'show'])
  })

  it('names a side whose path ends in a folder by its revision alone', async () => {
    const world = newWorld()
    world.shown.set('HEAD:src/', bytesOf('tree HEAD:src/\n\na.txt\n'))
    const side = { revision: 'HEAD', relPath: 'src/' }
    expect(await new RevisionFileService(gitOver(world)).fileAt(side, ROOT)).toEqual({
      file: { path: null, name: 'file @ HEAD', content: 'tree HEAD:src/\n\na.txt\n' }
    })
  })

  it('says a folder is in no repository, and asks git for nothing more', async () => {
    const world = { ...newWorld(), root: '' }
    expect(await new RevisionFileService(gitOver(world)).fileAt(SIDE, '/tmp')).toEqual({
      error: 'not-a-repo'
    })
    expect(world.ran).toHaveLength(1)
  })

  it('says a revision does not exist before it reads the file', async () => {
    const world = newWorld()
    const side = { revision: 'nope', relPath: 'a.txt' }
    expect(await new RevisionFileService(gitOver(world)).fileAt(side, ROOT)).toEqual({
      error: 'no-such-revision'
    })
    expect(world.ran).toHaveLength(2)
  })

  it('says a file is not in the revision', async () => {
    const service = new RevisionFileService(gitOver(newWorld()))
    expect(await service.fileAt(SIDE, ROOT)).toEqual({ error: 'not-in-revision' })
  })
})
