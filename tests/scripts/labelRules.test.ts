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

  it('flags an arrow between menu words, which a menu path writes as ▸', () => {
    const tree = {
      notices: { email: 'Add one under Security → Trusted keys.' },
      cli: { backup: 'Restore it from\nSecurity → Configuration → Restore.' }
    }
    expect(labelProblems(tree)).toEqual([
      'notices.email: a menu path is written with ▸, not → ("Security → Trusted")',
      'cli.backup: a menu path is written with ▸, not → ("Security → Configuration")'
    ])
  })

  it('leaves an arrow that means a conversion or a key', () => {
    const tree = {
      toolEpoch: { dateEpoch: 'Date → epoch', epochDate: 'Epoch → date' },
      crypt: { encrypt: 'Encrypt →', toCurrent: '→ Current' },
      tips: { keys: 'Press → on the tools row. Press ← to step back.' },
      notes: { where: 'Raise it in Settings ▸ Limits.' }
    }
    expect(labelProblems(tree)).toEqual([])
  })

  it.each([
    ['Add their key…', 'Add their key', 'it is Add trusted key'],
    ['Add key…', 'Add key', 'it is Add trusted key'],
    ['Add person…', 'Add person', 'it is Add trusted key'],
    ['Add trusted public key', 'trusted public key', 'it is Add trusted key'],
    ['Share my key…', 'Share my key', 'it is Share my public key'],
    ['Give them your key', 'Give them your key', 'it is Share my public key'],
    ['Compare pasted text ({mod}+T)', 'Compare pasted text', 'it is Paste mode'],
    ['Compare with text', 'Compare with text', 'it is Paste mode'],
    [
      'Export this diff as a picture (PNG)',
      'Export this diff as a picture',
      'it is Export as image'
    ],
    ['Save PNG…', 'Save PNG', 'writing to disk is Export'],
    ['identity keys and trusted hosts', 'trusted hosts', 'they are trusted keys'],
    ['your snippets and kept diffs', 'kept diffs', 'they are saved diffs'],
    ['on the clipboard and revealed', 'revealed', 'it is Show in folder']
  ])('flags the retired name in %j', (label, hit, why) => {
    expect(labelProblems({ some: { label } })).toEqual([
      `some.label: retired wording ${JSON.stringify(hit)} (${why})`
    ])
  })

  it('passes the one name each of those acts has', () => {
    const tree = {
      keys: { add: 'Add trusted key…', paste: 'Add trusted key from clipboard' },
      mine: { share: 'Share my public key…' },
      image: { title: 'Export as image', save: 'Export PNG…' },
      notes: { backup: 'identity keys, trusted keys and saved diffs' }
    }
    expect(labelProblems(tree)).toEqual([])
  })
})
