import { describe, expect, it } from 'vitest'
import { type World, openWorld } from './storeSubject'
import { textOf } from './windowSubject'

const DRAFT = { name: 'draft', ttlHours: 24, snapshot: { left: 'l' }, tags: [] }
const ENTRY = {
  name: 'notes',
  createdAt: 1,
  expiresAt: 2,
  snapshot: { left: 'l' },
  gone: undefined
}
const SNIPPET = { id: 's1', name: 'query', code: 'select 1' }

const sending = (sent: string[], failed: string[] = []): World => {
  const world = openWorld()
  world.main.lanSend = { told: { sent, failed: failed.map((name) => ({ name })) } }
  Object.assign(world.vault.answers, { entryForShare: Promise.resolve(ENTRY), draftEntry: ENTRY })
  return world
}

describe('sending over the local network', () => {
  it('sends a snippet as it is, says who got it and closes the picker', async () => {
    const { store, main, desk, vault } = sending(['Ana', 'Ben'])
    store.shareSnippet(SNIPPET)
    await store.sendTo(['fp-ana', '', 'fp-ben'])
    expect(main.asked).toEqual([
      ['lanSend', { snippet: SNIPPET, fingerprints: ['fp-ana', 'fp-ben'] }]
    ])
    expect(vault.asked).toEqual([])
    expect(desk.notices).toEqual([textOf('lan.share.sent', { names: 'Ana, Ben' })])
    expect(store.state()).toMatchObject({ snippet: null, isSending: false, sendFailure: null })
  })

  it('sends a saved diff as a plain copy of what the vault makes ready', async () => {
    const { store, main, vault } = sending(['Ana'])
    store.shareEntry('entry-1')
    await store.sendTo(['fp-ana'])
    expect(vault.asked).toEqual([['entryForShare', 'entry-1']])
    expect(main.asked).toEqual([
      [
        'lanSend',
        {
          diff: { name: 'notes', createdAt: 1, expiresAt: 2, snapshot: { left: 'l' } },
          fingerprints: ['fp-ana']
        }
      ]
    ])
    expect(store.state().entryId).toBeNull()
  })

  it('sends a draft before a saved diff, and a snippet before either', async () => {
    const { store, main, vault } = sending(['Ana'])
    store.shareEntry('entry-1')
    store.beginDraft(DRAFT)
    await store.sendTo(['fp-ana'])
    expect(vault.asked).toEqual([['draftEntry', DRAFT]])
    store.shareEntry('entry-1')
    store.shareSnippet(SNIPPET)
    await store.sendTo(['fp-ana'])
    expect(Object.keys(main.asked[1]?.[1] ?? {})).toEqual(['snippet', 'fingerprints'])
  })

  it('is sending while the send is on its way, and not after', async () => {
    const { store, main } = sending(['Ana'])
    const seen: boolean[] = []
    main.whileSending = (): void => void seen.push(store.state().isSending)
    store.shareSnippet(SNIPPET)
    await store.sendTo(['fp-ana'])
    expect(seen).toEqual([true])
    expect(store.state().isSending).toBe(false)
  })

  it.each([[[]], [['', null]]])('sends nothing to the recipients %j', async (fingerprints) => {
    const { store, main, vault } = sending(['Ana'])
    store.shareSnippet(SNIPPET)
    await store.sendTo(fingerprints)
    expect([main.asked, vault.asked]).toEqual([[], []])
    expect(store.state().snippet).toEqual(SNIPPET)
  })

  it('sends nothing when nothing is waiting, or the diff cannot be read', async () => {
    const { store, main, vault, desk } = sending(['Ana'])
    await store.sendTo(['fp-ana'])
    vault.answers['entryForShare'] = null
    store.shareEntry('entry-1')
    await store.sendTo(['fp-ana'])
    expect(main.asked).toEqual([])
    expect(desk.notices).toEqual([])
    expect(store.state().entryId).toBe('entry-1')
  })

  it('says it could not send, and keeps the picker open, when main refuses', async () => {
    const { store, main, desk } = sending([])
    main.lanSend = { refusal: 'off' }
    store.shareSnippet(SNIPPET)
    await store.sendTo(['fp-ana'])
    expect(desk.notices).toEqual([textOf('lan.share.failed')])
    expect(store.state()).toMatchObject({ snippet: SNIPPET, isSending: false, sendFailure: null })
  })

  it('says nothing and closes the picker when it reached no one and no one failed', async () => {
    const { store, desk } = sending([])
    store.shareSnippet(SNIPPET)
    await store.sendTo(['fp-ana'])
    expect(desk.notices).toEqual([])
    expect(store.state().snippet).toBeNull()
  })
})

describe('a send that did not reach everyone', () => {
  it('keeps who it missed and what was being sent, so a file can be made instead', async () => {
    const { store, desk } = sending(['Ana'], ['Ben'])
    store.shareEntry('entry-1')
    await store.sendTo(['fp-ana', 'fp-ben'])
    expect(store.state()).toMatchObject({
      entryId: null,
      sendFailure: {
        names: ['Ben'],
        fingerprints: ['fp-ana', 'fp-ben'],
        isSnippet: false,
        draft: null,
        entryId: 'entry-1'
      }
    })
    expect(desk.notices).toEqual([textOf('lan.share.sent', { names: 'Ana' })])
  })

  it('remembers a draft and that a snippet was being sent', async () => {
    const { store } = sending([], ['Ben'])
    store.beginDraft(DRAFT)
    await store.sendTo(['fp-ben'])
    expect(store.state().sendFailure).toMatchObject({
      draft: DRAFT,
      entryId: null,
      isSnippet: false
    })
    store.shareSnippet(SNIPPET)
    await store.sendTo(['fp-ben'])
    expect(store.state().sendFailure).toMatchObject({ isSnippet: true, draft: null })
  })

  it('makes a file for everyone it was sending to', async () => {
    const { store, vault, desk } = sending([], ['Ben'])
    vault.answers['share'] = { ok: true, to: 'Ana, Ben', path: '/out/a.diffbro' }
    store.shareEntry('entry-1')
    await store.sendTo(['fp-ana', 'fp-ben'])
    await store.createFileAfterFailure()
    expect(vault.asked.at(-1)).toEqual(['share', 'entry-1', ['fp-ana', 'fp-ben']])
    expect(desk.notices).toEqual(['Sealed shared diff for "Ana, Ben" written to /out/a.diffbro'])
    expect(store.state()).toMatchObject({ sendFailure: null, entryId: null })
  })

  it('makes a file from the draft it was sending', async () => {
    const { store, vault } = sending([], ['Ben'])
    vault.answers['shareDraft'] = { ok: true, to: 'Ben', path: '/out/a.diffbro' }
    store.beginDraft(DRAFT)
    await store.sendTo(['fp-ben'])
    await store.createFileAfterFailure()
    expect(vault.asked.at(-1)).toEqual(['shareDraft', DRAFT, ['fp-ben']])
  })

  it('is forgotten when its dialog is closed', async () => {
    const { store, vault } = sending([], ['Ben'])
    store.shareEntry('entry-1')
    await store.sendTo(['fp-ben'])
    const asked = vault.asked.length
    store.closeSendFailure()
    expect(store.state().sendFailure).toBeNull()
    expect(vault.asked).toHaveLength(asked)
  })
})
