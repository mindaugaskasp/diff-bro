import { describe, expect, it } from 'vitest'
import { isUnreadableLibrary } from '../../../../src/Modules/QuickLook/Domain/isUnreadableLibrary'
import { launcherGutter } from '../../../../src/Modules/QuickLook/Domain/launcherGutter'
import { launcherRoute } from '../../../../src/Modules/QuickLook/Domain/launcherRoute'

describe('how the card changes size', () => {
  it('lets clicks through a still window on macOS and Windows, and resizes it on Linux', () => {
    expect(['darwin', 'win32', 'linux'].map(launcherRoute)).toEqual([
      'overlay',
      'overlay',
      'native'
    ])
    expect(launcherGutter('overlay')).toBe(20)
    expect(launcherGutter('native')).toBe(0)
  })
})

describe('a library that cannot be read', () => {
  it('is stored text that is no object', () => {
    expect(['{oops', '[]', '"text"', 'null'].map(isUnreadableLibrary)).toEqual([
      true,
      true,
      true,
      true
    ])
  })

  it('is not one that is missing, blank or an object', () => {
    expect([null, '  ', '{}', '{"entries":[]}'].map(isUnreadableLibrary)).toEqual([
      false,
      false,
      false,
      false
    ])
  })
})
