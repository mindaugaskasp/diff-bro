import { describe, expect, it } from 'vitest'
import { openFlowWorld } from './flowWorld'

const FAILURE = {
  names: ['Ana'],
  fingerprints: ['fp-ana'],
  isSnippet: false,
  draft: null,
  entryId: 'd1'
}

describe('making a file after a send that did not arrive', () => {
  it('seals one file for whoever missed it, however many times it is asked', async () => {
    const world = openFlowWorld()
    world.store.sendFailure = FAILURE
    await Promise.all([world.store.createFileAfterFailure(), world.store.createFileAfterFailure()])
    expect(world.asked).toEqual([['share', 'd1', ['fp-ana']]])
    expect(world.store.sendFailure).toBeNull()
  })
})
