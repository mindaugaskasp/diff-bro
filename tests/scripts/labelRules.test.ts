import { describe, expect, it } from 'vitest'
import { labelProblems } from '../../scripts/lib/labelRules.ts'

describe('labelProblems', () => {
  it('passes Title Case menu items, small words lower', () => {
    const tree = {
      menu: { edit: { copyPatch: 'Diff as Patch', theme: 'Switch to Light Theme' } }
    }
    expect(labelProblems(tree)).toEqual([])
  })

  it('flags a menu item that is not Title Case', () => {
    const tree = { menu: { view: { merge: 'Merge conflicts…' } } }
    expect(labelProblems(tree)).toEqual([
      'menu.view.merge: menu items are Title Case ("Merge conflicts…")'
    ])
  })

  it('leaves labels outside menu.* to sentence case', () => {
    expect(labelProblems({ toolbar: { copy: 'Copy diff' } })).toEqual([])
  })

  it('flags the word a starred item used to go by', () => {
    const tree = { rowMenu: { star: 'Unfavorite' }, tagTree: { starred: 'Favorites' } }
    expect(labelProblems(tree)).toEqual([
      'rowMenu.star: retired wording "Unfavorite" (a starred item is Pinned: Pin, Unpin)',
      'tagTree.starred: retired wording "Favorites" (a starred item is Pinned: Pin, Unpin)'
    ])
    expect(labelProblems({ rowMenu: { star: 'Unpin' }, tagTree: { starred: 'Pinned' } })).toEqual(
      []
    )
  })

  it('flags a retired synonym anywhere in the catalogue', () => {
    const tree = { keysPanel: { send: 'Send my key' }, toolbar: { mode: 'Paste text mode' } }
    expect(labelProblems(tree)).toEqual([
      'keysPanel.send: retired wording "Send my key" (Share is the verb for your key)',
      'toolbar.mode: retired wording "Paste text mode" (it is Paste mode)'
    ])
  })
})
