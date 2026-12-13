import { afterEach, describe, expect, it } from 'vitest'
import { demoPayloads } from './mainSubject'
import { ask, closeStartup, launchStartup, sidesOf } from './startupSubject'

afterEach(closeStartup)

describe('the demo pair channel', () => {
  it('answers nothing until main registers it', async () => {
    const startup = await launchStartup()
    await expect(ask(startup, 'demo:files')).rejects.toThrow('nothing answers demo:files')
  })

  it('ignores whatever the page sends and answers the pair, contents and all', async () => {
    const startup = await launchStartup()
    startup.registerDemoIpc()
    expect(await ask(startup, 'demo:files', { path: '/etc/passwd' })).toEqual(demoPayloads())
    expect(await ask(startup, 'demo:files')).toEqual(demoPayloads())
  })

  it('names no path on disk: each side is its contents alone', async () => {
    const startup = await launchStartup()
    startup.registerDemoIpc()
    const pair = sidesOf(await ask(startup, 'demo:files'))
    expect(pair).toHaveLength(2)
    for (const side of pair) {
      expect(side['path']).toBeNull()
      expect(typeof side['content']).toBe('string')
      expect(typeof side['name']).toBe('string')
    }
  })

  it('hands each page its own copy', async () => {
    const startup = await launchStartup()
    startup.registerDemoIpc()
    const first = sidesOf(await ask(startup, 'demo:files'))
    if (first[0]) first[0]['content'] = 'changed'
    const second = sidesOf(await ask(startup, 'demo:files'))
    expect(second[0]?.['content']).not.toBe('changed')
  })
})
