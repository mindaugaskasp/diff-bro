import { afterEach, describe, expect, it } from 'vitest'
import { ask, askFrom, closeStartup, launchStartup, openFullScreenable } from './startupSubject'

afterEach(closeStartup)

const CHANNEL = 'window:fullscreen-state'

describe('presentation mode full screen', () => {
  it('answers no from a page with no window round it, and sets nothing', async () => {
    const startup = await launchStartup()
    startup.registerPresentationIpc()
    const other = openFullScreenable(true)
    expect(await ask(startup, CHANNEL, true)).toBe(false)
    expect(await ask(startup, CHANNEL)).toBe(false)
    expect(other.steps).toEqual([])
  })

  it('reads the state when asked with no flag, changing nothing', async () => {
    const startup = await launchStartup()
    startup.registerPresentationIpc()
    const plain = openFullScreenable(false)
    const full = openFullScreenable(true)
    expect(await askFrom(plain.webContents, startup, CHANNEL)).toBe(false)
    expect(await askFrom(full.webContents, startup, CHANNEL)).toBe(true)
    expect([...plain.steps, ...full.steps]).toEqual([])
  })

  it.each([['yes'], [1], [0], [null], [{ flag: true }]])(
    'reads, never sets, for a flag that is not a boolean: %j',
    async (flag) => {
      const startup = await launchStartup()
      startup.registerPresentationIpc()
      const made = openFullScreenable(false)
      expect(await askFrom(made.webContents, startup, CHANNEL, flag)).toBe(false)
      expect(made.steps).toEqual([])
    }
  )

  it('enters full screen on true and answers what took effect', async () => {
    const startup = await launchStartup()
    startup.registerPresentationIpc()
    const made = openFullScreenable(false)
    expect(await askFrom(made.webContents, startup, CHANNEL, true)).toBe(true)
    expect(made.steps).toEqual(['setFullScreen true'])
  })

  it('leaves full screen on false', async () => {
    const startup = await launchStartup()
    startup.registerPresentationIpc()
    const made = openFullScreenable(true)
    expect(await askFrom(made.webContents, startup, CHANNEL, false)).toBe(false)
    expect(made.steps).toEqual(['setFullScreen false'])
  })

  it('asks the window nothing when it is already where the flag says', async () => {
    const startup = await launchStartup()
    startup.registerPresentationIpc()
    const full = openFullScreenable(true)
    const plain = openFullScreenable(false)
    expect(await askFrom(full.webContents, startup, CHANNEL, true)).toBe(true)
    expect(await askFrom(plain.webContents, startup, CHANNEL, false)).toBe(false)
    expect([...full.steps, ...plain.steps]).toEqual([])
  })

  it('acts on the asking window only', async () => {
    const startup = await launchStartup()
    startup.registerPresentationIpc()
    const asking = openFullScreenable(false)
    const other = openFullScreenable(false)
    await askFrom(asking.webContents, startup, CHANNEL, true)
    expect(asking.steps).toEqual(['setFullScreen true'])
    expect(other.steps).toEqual([])
  })
})
