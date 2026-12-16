import { describe, expect, it } from 'vitest'
import { searchFolders } from '../../../../src/Modules/Runner/Infrastructure/searchFolders'

describe('searchFolders', () => {
  it('looks for PHP on Windows in no folder any user may create at the root of C:', () => {
    const folders = searchFolders({
      platform: 'win32',
      language: 'php',
      home: String.raw`C:\Users\me`,
      env: { Path: String.raw`C:\Tools` }
    })
    expect(folders).toEqual([
      String.raw`C:\Tools`,
      String.raw`C:\Users\me\scoop\shims`,
      String.raw`C:\ProgramData\chocolatey\bin`
    ])
  })
})
