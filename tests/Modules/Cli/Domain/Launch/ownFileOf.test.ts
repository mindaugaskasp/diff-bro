import { describe, expect, it } from 'vitest'
import { ownFileOf } from '../../../../../src/Modules/Cli/Domain/Launch/ownFileOf'

describe('ownFileOf', () => {
  it('reads a sealed diff as an import of it', () => {
    expect(ownFileOf(['/in/from-ana.diffbro'])).toEqual({
      name: 'import-shared-diff',
      path: '/in/from-ana.diffbro'
    })
  })

  it('reads a public key as adding it, whatever the case of its ending', () => {
    expect(ownFileOf(['C:\\in\\ANA.DIFFBROKEY'])).toEqual({
      name: 'add-trusted-key',
      path: 'C:\\in\\ANA.DIFFBROKEY'
    })
  })

  it('takes the key first when both arrive at once, as a drop does', () => {
    expect(ownFileOf(['/in/a.diffbro', '/in/ana.diffbrokey'])).toEqual({
      name: 'add-trusted-key',
      path: '/in/ana.diffbrokey'
    })
  })

  it.each([[[]], [['/in/notes.txt', '/in/b.json']], [['/in/x.diffbrosnip']], [['/in/diffbro']]])(
    'leaves %j to Open With',
    (files) => {
      expect(ownFileOf(files)).toBeNull()
    }
  )
})
