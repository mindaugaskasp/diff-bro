import { describe, expect, it } from 'vitest'
import { type World, composedEmail, openWorld } from './storeSubject'
import { refusalText, textOf } from './windowSubject'

const DRAFT = { name: 'draft', ttlHours: 24, snapshot: { left: 'l' }, tags: ['q3'] }
const WRITTEN = { ok: true, to: 'Ana, Ben', path: '/out/a.diffbro' }
const IMPORTED = { ok: true, id: 'in-1', entry: { name: 'notes' }, from: 'Ana' }

const sharing = (answers: Record<string, unknown>): World => {
  const world = openWorld()
  Object.assign(world.vault.answers, answers)
  return world
}

describe('a fresh window', () => {
  it('shares nothing, trusts no one and has no dialog open', () => {
    expect(openWorld().store.state()).toEqual({
      isSavingToShare: false,
      entryId: null,
      draft: null,
      snippet: null,
      pendingKey: null,
      pendingRemoval: null,
      lastAdded: null,
      trusted: [],
      isTrustedOpen: false,
      isKeyDialogOpen: false,
      isRotateOpen: false,
      isSending: false,
      sendFailure: null
    })
  })
})

describe('starting to share', () => {
  it('saves the diff on screen first: a sealed file needs a name and an end', () => {
    const { store, desk } = openWorld()
    store.shareCurrent()
    expect(store.state().isSavingToShare).toBe(true)
    expect(desk.isSaveDialogOpen).toBe(true)
    expect(desk.notices).toEqual([])
  })

  it('says there is nothing to share when nothing is on screen', () => {
    const { store, desk } = openWorld()
    desk.canSave = false
    store.shareCurrent()
    expect(store.state().isSavingToShare).toBe(false)
    expect(desk.isSaveDialogOpen).toBe(false)
    expect(desk.notices).toEqual([textOf('shareNotices.nothingToShareYetLoad')])
  })

  it('opens the recipient picker on a saved diff, a draft or a snippet', () => {
    const { store } = openWorld()
    store.shareEntry('entry-1')
    store.beginDraft(DRAFT)
    store.shareSnippet({ id: 's1', name: 'query' })
    expect(store.state()).toMatchObject({
      entryId: 'entry-1',
      draft: DRAFT,
      snippet: { id: 's1', name: 'query' }
    })
  })

  it('closes the picker without sharing', () => {
    const { store, vault, main } = openWorld()
    store.shareEntry('entry-1')
    store.beginDraft(DRAFT)
    store.shareSnippet({ id: 's1' })
    store.dismiss()
    expect(store.state()).toMatchObject({ entryId: null, draft: null, snippet: null })
    expect([vault.asked, main.asked]).toEqual([[], []])
  })
})

describe('sealing a file for the people picked', () => {
  it('seals a saved diff and says where the file went', async () => {
    const { store, vault, desk } = sharing({ share: WRITTEN })
    store.shareEntry('entry-1')
    await store.shareTo(['fp-ana', 'fp-ben'])
    expect(vault.asked).toEqual([['share', 'entry-1', ['fp-ana', 'fp-ben']]])
    expect(desk.notices).toEqual(['Sealed shared diff for "Ana, Ben" written to /out/a.diffbro'])
    expect(desk.savedMarks).toBe(0)
    expect(store.state()).toMatchObject({ entryId: null, draft: null })
  })

  it('seals a draft, which is then saved', async () => {
    const { store, vault, desk } = sharing({ shareDraft: WRITTEN })
    store.beginDraft(DRAFT)
    await store.shareTo('fp-ana')
    expect(vault.asked).toEqual([['shareDraft', DRAFT, ['fp-ana']]])
    expect(desk.savedMarks).toBe(1)
    expect(desk.notices).toEqual(['Sealed shared diff for "Ana, Ben" written to /out/a.diffbro'])
  })

  it('seals the draft when both a draft and a saved diff are waiting', async () => {
    const { store, vault } = sharing({ shareDraft: WRITTEN })
    store.shareEntry('entry-1')
    store.beginDraft(DRAFT)
    await store.shareTo(['fp-ana'])
    expect(vault.asked.map(([name]) => name)).toEqual(['shareDraft'])
  })

  it('says so when the file went out but the sender has no copy of it', async () => {
    const { store, desk } = sharing({ shareDraft: { ...WRITTEN, localCopy: false } })
    store.beginDraft(DRAFT)
    await store.shareTo(['fp-ana'])
    expect(desk.savedMarks).toBe(0)
    expect(desk.notices).toEqual([
      'Sealed shared diff for "Ana, Ben" written to /out/a.diffbro — but your own copy could not be saved, so this diff is not in your saved list.'
    ])
  })

  it.each([['expired'], ['unknown-recipient'], ['identity-unavailable'], ['some-new-code']])(
    'says why nothing was sealed: %s',
    async (refusal) => {
      const { store, desk } = sharing({ share: { error: refusal } })
      store.shareEntry('entry-1')
      await store.shareTo(['fp-ana'])
      expect(desk.notices).toEqual([refusalText(refusal, 'shareErrors.sharingFailed')])
      expect(desk.savedMarks).toBe(0)
    }
  )

  it('says nothing when the save dialog was closed', async () => {
    const { store, desk } = sharing({ share: { canceled: true } })
    store.shareEntry('entry-1')
    await store.shareTo(['fp-ana'])
    expect(desk.notices).toEqual([])
    expect(store.state().entryId).toBeNull()
  })

  it.each([[[]], [['', null, undefined]], [''], [null]])(
    'seals nothing for the recipients %j, and keeps the picker open',
    async (fingerprints) => {
      const { store, vault } = sharing({ share: WRITTEN })
      store.shareEntry('entry-1')
      await store.shareTo(fingerprints)
      expect(vault.asked).toEqual([])
      expect(store.state().entryId).toBe('entry-1')
    }
  )

  it('leaves out recipients that are nothing, and hands over a list of its own', async () => {
    const { store, vault } = sharing({ share: WRITTEN })
    store.shareEntry('entry-1')
    const picked = ['fp-ana', '', 'fp-ben']
    await store.shareTo(picked)
    const [[, , sent] = []] = vault.asked
    expect(sent).toEqual(['fp-ana', 'fp-ben'])
    expect(sent).not.toBe(picked)
  })
})

describe('emailing a sealed file', () => {
  const picked = [
    { fingerprint: 'fp-ana', label: 'Ana', email: 'ana@x.io', sign: 'never sent on' },
    { fingerprint: 'fp-ben', label: 'Ben', email: 'ben@x.io' }
  ]
  const entry = { name: 'notes', snapshot: {} }

  it('composes for a saved diff, naming who it is for, and closes the picker', async () => {
    const { store, vault, desk } = sharing({ entryForShare: Promise.resolve(entry) })
    store.shareEntry('entry-1')
    await store.emailTo(['fp-ana', 'fp-ben'], picked)
    expect(vault.asked).toEqual([['entryForShare', 'entry-1']])
    expect(desk.composed).toMatchObject([
      {
        entry: entry,
        recipientFps: ['fp-ana', 'fp-ben'],
        to: [
          { fingerprint: 'fp-ana', label: 'Ana', email: 'ana@x.io' },
          { fingerprint: 'fp-ben', label: 'Ben', email: 'ben@x.io' }
        ]
      }
    ])
    expect(Object.keys(composedEmail(desk.composed[0]).shown[0] ?? {})).toHaveLength(3)
    expect(store.state()).toMatchObject({ entryId: null, draft: null, snippet: null })
  })

  it('composes for a draft, and for no one shown when none is given', async () => {
    const { store, vault, desk } = sharing({ draftEntry: entry })
    store.beginDraft(DRAFT)
    await store.emailTo('fp-ana')
    expect(vault.asked).toEqual([['draftEntry', DRAFT]])
    expect(desk.composed).toMatchObject([{ entry: entry, recipientFps: ['fp-ana'], to: [] }])
  })

  it('keeps the picker open when the composer does not open', async () => {
    const { store, desk } = sharing({ entryForShare: entry })
    desk.composeOutcome = 'refused'
    store.shareEntry('entry-1')
    await store.emailTo(['fp-ana'], picked)
    expect(store.state().entryId).toBe('entry-1')
  })

  it('says a diff that cannot be read was not sealed', async () => {
    const { store, desk } = sharing({ entryForShare: null })
    store.shareEntry('entry-1')
    await store.emailTo(['fp-ana'], picked)
    expect(desk.composed).toEqual([])
    expect(desk.notices).toEqual([textOf('shareNotices.thatDiffCouldNotBe')])
    expect(store.state().entryId).toBe('entry-1')
  })

  it('says the same when nothing is waiting to be shared', async () => {
    const { store, vault, desk } = openWorld()
    await store.emailTo(['fp-ana'])
    expect(vault.asked).toEqual([])
    expect(desk.notices).toEqual([textOf('shareNotices.thatDiffCouldNotBe')])
  })

  it.each([[[]], [[null, '']], [undefined]])(
    'composes nothing for the recipients %j',
    async (recipients) => {
      const { store, vault, desk } = sharing({ entryForShare: entry })
      store.shareEntry('entry-1')
      await store.emailTo(recipients, picked)
      expect([vault.asked, desk.composed, desk.notices]).toEqual([[], [], []])
    }
  )

  it('records who a saved diff went to, once the file is written', async () => {
    const { store, vault, desk } = sharing({ entryForShare: entry })
    store.shareEntry('entry-1')
    await store.emailTo(['fp-ana', ''], picked)
    const { sealed } = composedEmail(desk.composed[0])
    expect(vault.asked).toHaveLength(1)
    expect(await sealed()).toBe(true)
    expect(vault.asked[1]).toEqual(['recordShare', 'entry-1', ['fp-ana']])
    expect(desk.savedMarks).toBe(0)
  })

  it("saves the sender's own copy of a draft, once the file is written", async () => {
    const { store, vault, desk } = sharing({ draftEntry: entry, saveShareTwin: 'twin-1' })
    store.beginDraft(DRAFT)
    await store.emailTo(['fp-ana'], picked)
    const { sealed } = composedEmail(desk.composed[0])
    expect(await sealed()).toBe('twin-1')
    expect(vault.asked[1]).toEqual(['saveShareTwin', DRAFT, ['fp-ana']])
    expect(desk.savedMarks).toBe(1)
  })

  it('does not call a draft saved when its copy could not be', async () => {
    const { store, desk } = sharing({ draftEntry: entry, saveShareTwin: null })
    store.beginDraft(DRAFT)
    await store.emailTo(['fp-ana'], picked)
    const { sealed } = composedEmail(desk.composed[0])
    expect(await sealed()).toBeNull()
    expect(desk.savedMarks).toBe(0)
  })
})

describe('a sealed file that arrives', () => {
  it('opens a picked one when nothing is on screen', async () => {
    const { store, vault, desk } = sharing({ importShared: IMPORTED, load: { left: 'l' } })
    await store.importShared()
    expect(vault.asked).toEqual([['importShared'], ['load', 'in-1']])
    expect(desk.restored).toEqual([{ left: 'l' }])
    expect(desk.openedAs).toEqual([{ diffSaved: true, entryId: 'in-1', name: 'notes' }])
    expect(desk.notices).toEqual(['Opened "notes" from Ana — same expiry as on the sender.'])
  })

  it('keeps the diff on screen and says where the picked one is', async () => {
    const { store, vault, desk } = sharing({ importShared: IMPORTED })
    desk.hasActive = true
    await store.importShared()
    expect(vault.asked).toEqual([['importShared']])
    expect(desk.restored).toEqual([])
    expect(desk.notices).toEqual([
      'Imported "notes" from Ana into External diffs — kept your current diff open; select it there to view.'
    ])
  })

  it('opens a dropped one whatever is on screen', async () => {
    const answers = { importSharedFromPath: IMPORTED, load: { left: 'l' } }
    const { store, vault, desk } = sharing(answers)
    desk.hasActive = true
    await store.receiveDroppedDiff('/in/a.diffbro')
    expect(vault.asked).toEqual([
      ['importSharedFromPath', '/in/a.diffbro'],
      ['load', 'in-1']
    ])
    expect(desk.restored).toEqual([{ left: 'l' }])
    expect(desk.notices).toEqual(['Imported "notes" from Ana — same expiry as on the sender.'])
  })

  it('still says it arrived when it cannot be opened', async () => {
    const { store, desk } = sharing({ importShared: IMPORTED, load: null })
    await store.importShared()
    expect(desk.restored).toEqual([])
    expect(desk.notices).toHaveLength(1)
  })

  it.each([['expired'], ['not-for-you'], ['renamed'], ['some-new-code']])(
    'says why one was not taken: %s',
    async (refusal) => {
      const answers = { importShared: { error: refusal }, importSharedFromPath: { error: refusal } }
      const { store, vault, desk } = sharing(answers)
      await store.importShared()
      await store.receiveDroppedDiff('/in/a.diffbro')
      const said = refusalText(refusal, 'shareErrors.importFailed')
      expect(desk.notices).toEqual([said, said])
      expect(vault.asked.map(([name]) => name)).toEqual(['importShared', 'importSharedFromPath'])
    }
  )

  it('says nothing when the picker was closed', async () => {
    const answers = { importShared: { canceled: true }, importSharedFromPath: { canceled: true } }
    const { store, desk } = sharing(answers)
    await store.importShared()
    await store.receiveDroppedDiff('/in/a.diffbro')
    expect(desk.notices).toEqual([])
  })
})
