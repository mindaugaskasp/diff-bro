import { describe, expect, it } from 'vitest'
import { type Store, openWorld } from './storeSubject'
import { textOf } from './windowSubject'

const KEY = { format: 'diffbro-key/2', sign: 's', box: 'b' }
const OFFER = { key: KEY, fingerprint: 'fp-ben', defaultLabel: 'Ben', vouchedBy: 'Ana' }
const PENDING = { key: KEY, fingerprint: 'fp-ben', label: 'Ben', vouchedBy: 'Ana' }
const untilSettled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

type HandOut = 'exportKey' | 'copyKey' | 'emailKey'
const handOut = (store: Store, way: HandOut, label: unknown): Promise<void> => store[way](label)

const NAME_REFUSALS: [string, string][] = [
  ['name-too-long', textOf('shareNotices.keyNameTooLong', { max: 40 })],
  ['name-taken', textOf('shareNotices.keyNameTaken')],
  ['name-empty', textOf('keyName.empty')]
]

describe("handing out this machine's key", () => {
  it('writes it to a file and says what to do with it', async () => {
    const { store, main, desk } = openWorld()
    main.exportKey = { told: { path: '/out/k.diffbrokey', fingerprint: 'fp-me' } }
    store.put({ isKeyDialogOpen: true })
    await store.exportKey('Ana laptop')
    expect(main.asked).toEqual([['exportKey', 'Ana laptop']])
    expect(store.state().isKeyDialogOpen).toBe(false)
    expect(desk.notices).toEqual([
      'Your public key was saved. Send this file to the other person — they import it. To receive their diffs, import THEIR key (Security ▸ Add Trusted Key).'
    ])
  })

  it('copies it and says what to do with it', async () => {
    const { store, main, desk } = openWorld()
    main.copyKey = { told: { fingerprint: 'fp-me' } }
    store.put({ isKeyDialogOpen: true })
    await store.copyKey('Ana laptop')
    expect(main.asked).toEqual([['copyKey', 'Ana laptop']])
    expect(store.state().isKeyDialogOpen).toBe(false)
    expect(desk.notices).toEqual([
      'Your public key was copied. Send it to the other person — they import it. To receive their diffs, import THEIR key.'
    ])
  })

  it('emails it, revealing the file as the person prefers', async () => {
    const { store, main, desk } = openWorld()
    main.emailKey = { told: { name: 'Ana.diffbrokey' } }
    store.put({ isKeyDialogOpen: true })
    await store.emailKey('Ana laptop')
    desk.shouldReveal = false
    await store.emailKey('Ana laptop')
    expect(main.asked).toEqual([
      ['emailKey', { label: 'Ana laptop', shouldReveal: true }],
      ['emailKey', { label: 'Ana laptop', shouldReveal: false }]
    ])
    expect(store.state().isKeyDialogOpen).toBe(false)
    expect(desk.notices[0]).toBe(textOf('shareNotices.keyEmailOpened'))
  })

  it.each([
    ['no-mail-app', 'shareNotices.keyEmailNoMailApp'],
    ['some-new-code', 'shareNotices.keyEmailFailed']
  ])('closes the dialog and says why the email did not open: %s', async (refusal, key) => {
    const { store, main, desk } = openWorld()
    main.emailKey = { refusal }
    store.put({ isKeyDialogOpen: true })
    await store.emailKey('x')
    expect(store.state().isKeyDialogOpen).toBe(false)
    expect(desk.notices).toEqual([textOf(key)])
  })

  it.each([['exportKey'], ['copyKey'], ['emailKey']] as const)(
    'leaves the dialog as it is and says nothing when %s is closed',
    async (way) => {
      const { store, desk } = openWorld()
      store.put({ isKeyDialogOpen: true })
      await handOut(store, way, 'x')
      expect(store.state().isKeyDialogOpen).toBe(true)
      expect(desk.notices).toEqual([])
    }
  )

  it.each([['exportKey'], ['copyKey']] as const)(
    'says nothing for a refusal of %s that is not about the name',
    async (way) => {
      const { store, main, desk } = openWorld()
      Object.assign(main, { [way]: { refusal: 'identity-unavailable' } })
      await handOut(store, way, 'x')
      expect(desk.notices).toEqual([])
      expect(store.state().isKeyDialogOpen).toBe(false)
    }
  )

  describe.each([['exportKey'], ['copyKey'], ['emailKey']] as const)('by %s', (way) => {
    it.each(NAME_REFUSALS)(
      'opens the naming dialog again when main says %s',
      async (refusal, said) => {
        const { store, main, desk } = openWorld()
        Object.assign(main, { [way]: { refusal } })
        await handOut(store, way, 'x'.repeat(41))
        expect(desk.notices).toEqual([said])
        expect(store.state().isKeyDialogOpen).toBe(true)
      }
    )
  })
})

describe('a key offered to this machine', () => {
  it('waits for its name when its file is dropped', async () => {
    const { store, main } = openWorld()
    main.readKeyFile = { told: OFFER }
    await store.receiveDroppedKey('/in/ben.diffbrokey')
    expect(main.asked).toEqual([['readKeyFile', '/in/ben.diffbrokey']])
    expect(store.state().pendingKey).toEqual(PENDING)
  })

  it('has no voucher when main names none', async () => {
    const { store, main } = openWorld()
    main.readKeyFile = { told: { key: KEY, fingerprint: 'fp-ben', defaultLabel: 'Ben' } }
    await store.receiveDroppedKey('/in/ben.diffbrokey')
    expect(store.state().pendingKey).toEqual({ ...PENDING, vouchedBy: null })
  })

  it.each([
    ['own-key', textOf('shareNotices.thatsYourOwnKey')],
    ['not-a-key', textOf('shareNotices.thatFileIsNotA2')],
    ['not-permitted', textOf('shareNotices.thatFileIsNotA2')],
    ...NAME_REFUSALS
  ])('says why a dropped file is not offered: %s', async (refusal, said) => {
    const { store, main, desk } = openWorld()
    main.readKeyFile = { refusal }
    await store.receiveDroppedKey('/in/x.diffbrokey')
    expect(desk.notices).toEqual([said])
    expect(store.state().pendingKey).toBeNull()
  })

  it('waits for its name when it is pasted, marked as from the clipboard', async () => {
    const { store, main } = openWorld()
    main.clipboardKey = { told: OFFER }
    await store.pasteKey()
    expect(main.asked).toEqual([['clipboardKey']])
    expect(store.state().pendingKey).toEqual({ ...PENDING, source: 'clipboard' })
  })

  it.each([
    ['own-key', textOf('shareNotices.thatsYourOwnKey')],
    ['no-key', textOf('shareNotices.noKeyOnClipboard')],
    ...NAME_REFUSALS
  ])('says why nothing was pasted, and opens no picker: %s', async (refusal, said) => {
    const { store, main, desk } = openWorld()
    main.clipboardKey = { refusal }
    await store.pasteKey()
    expect(desk.notices).toEqual([said])
    expect(main.asked).toEqual([['clipboardKey']])
  })

  it('is taken from the clipboard before any picker opens', async () => {
    const { store, main } = openWorld()
    main.clipboardKey = { told: OFFER }
    await store.addKey()
    expect(main.asked).toEqual([['clipboardKey']])
    expect(store.state().pendingKey).toEqual({ ...PENDING, source: 'clipboard' })
  })

  it.each([['no-key'], ['own-key'], ['name-too-long']])(
    'falls through to the picker, saying nothing, when the clipboard answers %s',
    async (refusal) => {
      const { store, main, desk } = openWorld()
      main.clipboardKey = { refusal }
      main.pickKey = { told: OFFER }
      await store.addKey()
      expect(main.asked).toEqual([['clipboardKey'], ['pickKey']])
      expect(store.state().pendingKey).toEqual(PENDING)
      expect(desk.notices).toEqual([])
    }
  )

  it('goes straight to the picker when asked to skip the clipboard', async () => {
    const { store, main } = openWorld()
    main.clipboardKey = { told: OFFER }
    await store.addKey(true)
    expect(main.asked).toEqual([['pickKey']])
    expect(store.state().pendingKey).toBeNull()
    await store.addKey(false)
    expect(main.asked[1]).toEqual(['clipboardKey'])
  })

  it.each([
    ['own-key', textOf('shareNotices.thatsYourOwnKey')],
    ['not-a-key', textOf('shareNotices.thatFileIsNotA')],
    ...NAME_REFUSALS
  ])('says why a picked file is not offered: %s', async (refusal, said) => {
    const { store, main, desk } = openWorld()
    main.pickKey = { refusal }
    await store.addKey()
    expect(desk.notices).toEqual([said])
    expect(store.state().pendingKey).toBeNull()
  })

  it('says nothing when the picker is closed', async () => {
    const { store, desk } = openWorld()
    await store.addKey()
    expect(desk.notices).toEqual([])
  })
})

describe('trusting a key that was offered', () => {
  it('trusts it under the name given, then shows it in the keys panel', async () => {
    const { store, main, desk } = openWorld()
    main.trustKey = { told: { label: 'Ben K', fingerprint: 'fp-ben', vouchedBy: null } }
    main.trustedKeys = [{ fingerprint: 'fp-ben', label: 'Ben K', email: null }]
    store.put({ pendingKey: PENDING })
    await store.confirmKey('Ben K')
    await untilSettled()
    expect(main.asked).toEqual([['trustKey', KEY, 'Ben K'], ['trustedKeys']])
    expect(desk.notices).toEqual(['Now trusting "Ben K" (fp-b en).'])
    expect(desk.sidebar).toEqual([
      ['panel', 'keys'],
      ['collapsed', false]
    ])
    expect(store.state()).toMatchObject({
      pendingKey: null,
      lastAdded: 'fp-ben',
      trusted: [{ fingerprint: 'fp-ben', label: 'Ben K', email: null }]
    })
  })

  it.each([
    ['not-a-key', textOf('shareNotices.couldNotAddThatKey')],
    ['own-key', textOf('shareNotices.couldNotAddThatKey')],
    ['trust-store-unreadable', textOf('shareNotices.trustStoreUnreadable')],
    ...NAME_REFUSALS
  ])('says why it was not trusted, and forgets the offer: %s', async (refusal, said) => {
    const { store, main, desk } = openWorld()
    main.trustKey = { refusal }
    store.put({ pendingKey: PENDING })
    await store.confirmKey('Ben')
    expect(desk.notices).toEqual([said])
    expect(store.state()).toMatchObject({ pendingKey: null, lastAdded: null })
    expect(desk.sidebar).toEqual([])
  })

  it('says it could not be added when the call itself fails, or the dialog answer is nothing', async () => {
    const { store, main, desk } = openWorld()
    main.trustKey = { isFaulty: true }
    store.put({ pendingKey: PENDING })
    await store.confirmKey('Ben')
    store.put({ pendingKey: PENDING })
    main.trustKey = { isClosed: true }
    await store.confirmKey('Ben')
    const said = textOf('shareNotices.couldNotAddThatKey')
    expect(desk.notices).toEqual([said, said])
    expect(store.state().pendingKey).toBeNull()
  })

  it('asks main for nothing when no key is waiting', async () => {
    const { store, main } = openWorld()
    await store.confirmKey('Ben')
    expect(main.asked).toEqual([])
  })

  it('forgets an offer that is cancelled', () => {
    const { store, main } = openWorld()
    store.put({ pendingKey: PENDING })
    store.cancelKey()
    expect(store.state().pendingKey).toBeNull()
    expect(main.asked).toEqual([])
  })
})

describe('what the store says and lists', () => {
  it.each(NAME_REFUSALS)('says a refusal about a key name: %s', (refusal, said) => {
    const { store, desk } = openWorld()
    expect(store.isKeyNameNoticed(refusal)).toBe(true)
    expect(desk.notices).toEqual([said])
    expect(store.state().isKeyDialogOpen).toBe(false)
  })

  it.each([['not-a-key'], [undefined], [null], ['']])(
    'says nothing for the refusal %j, which is not about a name',
    (refusal) => {
      const { store, desk } = openWorld()
      expect(store.isKeyNameNoticed(refusal)).toBe(false)
      expect(desk.notices).toEqual([])
    }
  )

  it('says an address was not usable', () => {
    const { store, desk } = openWorld()
    store.noticeBadEmail()
    expect(desk.notices).toEqual([textOf('shareNotices.thatIsNotAUsable')])
  })

  it('lists the trusted keys main holds, and none where it lists nothing', async () => {
    const { store, main } = openWorld()
    main.trustedKeys = [{ fingerprint: 'fp-ana', label: 'Ana', email: 'ana@x.io' }]
    await store.refreshTrusted()
    expect(store.state().trusted).toEqual(main.trustedKeys)
    main.trustedKeys = null
    await store.refreshTrusted()
    expect(store.state().trusted).toEqual([])
  })

  it('opens the keys panel on a fresh list', async () => {
    const { store, main, desk } = openWorld()
    main.trustedKeys = [{ fingerprint: 'fp-ana', label: 'Ana', email: null }]
    store.openKeysPanel()
    await untilSettled()
    expect(desk.sidebar).toEqual([
      ['panel', 'keys'],
      ['collapsed', false]
    ])
    expect(store.state().trusted).toHaveLength(1)
  })

  it('holds what its dialogs set', () => {
    const { store } = openWorld()
    const change = {
      pendingRemoval: { fingerprint: 'fp-ana', label: 'Ana' },
      lastAdded: 'fp-ana',
      isTrustedOpen: true,
      isKeyDialogOpen: true,
      isRotateOpen: true,
      isSavingToShare: true
    }
    store.put(change)
    expect(store.state()).toMatchObject(change)
  })
})
