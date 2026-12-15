import { afterEach, describe, expect, it } from 'vitest'
import { keysOn, restorePlatform } from './helpersSubject'

afterEach(() => {
  restorePlatform()
})

describe('the key labels a platform shows', () => {
  it('reads a Mac by its platform, in any case', async () => {
    for (const platform of ['MacIntel', 'macintosh']) {
      expect(await keysOn(platform)).toEqual({
        isMac: true,
        isWindows: false,
        modifier: 'Cmd',
        platformId: 'darwin'
      })
    }
  })

  it('reads Windows by its platform, in any case', async () => {
    for (const platform of ['Win32', 'win64']) {
      expect(await keysOn(platform)).toEqual({
        isMac: false,
        isWindows: true,
        modifier: 'Ctrl',
        platformId: 'win32'
      })
    }
  })

  it('reads anything else as Linux', async () => {
    for (const platform of ['Linux x86_64', '']) {
      expect(await keysOn(platform)).toEqual({
        isMac: false,
        isWindows: false,
        modifier: 'Ctrl',
        platformId: 'linux'
      })
    }
  })
})
