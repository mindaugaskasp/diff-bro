import { describe, expect, it } from 'vitest'
import { fileAt, openComparison } from '../../../../Characterisation/Comparison/storeSubject'

describe('a file followed from a side and from its pasted input both', () => {
  it('is said once, as one file', async () => {
    const { typed: store, world } = openComparison()
    store.receive('left', fileAt('a.txt'))
    store.compareWithText()
    store.pasteRight = 'y'
    store.comparePasted()
    world.disk['/tmp/a.txt'] = fileAt('a.txt', 'moved on')
    await store.refreshFromDisk()
    expect([store.diskNotice, store.left?.content, store.pasteLeftFile?.content]).toEqual([
      '"a.txt" changed on disk — diff reloaded.',
      'moved on',
      'moved on'
    ])
  })
})
