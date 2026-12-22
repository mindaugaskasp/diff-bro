import { describe, expect, it } from 'vitest'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { openWorld } from './storeWorld'

const ANA = { fingerprint: 'fp-ana', label: 'Ana', email: null }
const BEN = { fingerprint: 'fp-ben', label: 'Ben', email: 'ben@x.io' }

describe('the trusted keys, kept from the window', () => {
  it('renames a key and reads the list again', async () => {
    const { store, main, notices } = openWorld()
    main.trusted = [{ ...ANA, label: 'Ana K' }]
    await store.renameTrusted('fp-ana', 'Ana K')
    expect(main.asked).toEqual([['rename', 'fp-ana', 'Ana K']])
    expect(store.trusted).toEqual([{ ...ANA, label: 'Ana K' }])
    expect(notices).toEqual([])
  })

  it.each([
    ['name-taken', t('shareNotices.keyNameTaken')],
    ['name-too-long', t('shareNotices.keyNameTooLong', { max: 40 })],
    ['name-empty', t('keyName.empty')]
  ] as const)(
    'says why a name was refused, and still reads the list: %s',
    async (refusal, said) => {
      const { store, main, notices } = openWorld()
      Object.assign(main, { renameRefusal: refusal, trusted: [ANA] })
      await store.renameTrusted('fp-ana', 'Ben')
      expect(notices).toEqual([said])
      expect(store.trusted).toEqual([ANA])
    }
  )

  it('says nothing for a key that is gone', async () => {
    const { store, main, notices } = openWorld()
    main.renameRefusal = 'unknown'
    await store.renameTrusted('fp-gone', 'Cy')
    expect(notices).toEqual([])
  })

  it('keeps an address and reads the list again', async () => {
    const { store, main, notices } = openWorld()
    main.trusted = [{ ...ANA, email: 'ana@x.io' }]
    await store.keepEmail('fp-ana', 'ana@x.io')
    expect(main.asked).toEqual([['email', 'fp-ana', 'ana@x.io']])
    expect(store.trusted[0]?.email).toBe('ana@x.io')
    expect(notices).toEqual([])
  })

  it('says an address was not usable, and nothing for a key that is gone', async () => {
    const { store, main, notices } = openWorld()
    main.emailRefusal = 'bad-email'
    await store.keepEmail('fp-ana', 'nope')
    expect(notices).toEqual([t('shareNotices.thatIsNotAUsable')])
    main.emailRefusal = 'unknown'
    await store.keepEmail('fp-gone', 'a@x.io')
    expect(notices).toHaveLength(1)
  })

  it('stops trusting the key waiting in the confirm dialog', async () => {
    const { store, main } = openWorld()
    store.askRemoval(BEN)
    store.$patch({ lastAdded: 'fp-ana' })
    await store.removePending()
    expect(main.asked).toEqual([['remove', 'fp-ben']])
    expect(store.pendingRemoval).toBeNull()
    expect(store.lastAdded).toBe('fp-ana')
  })

  it('stops marking a key as just added once it is let go', async () => {
    const { store } = openWorld()
    store.askRemoval(BEN)
    store.$patch({ lastAdded: 'fp-ben' })
    await store.removePending()
    expect(store.lastAdded).toBeNull()
  })

  it('copies a fingerprint as it is and says so, and says nothing when the copy failed', async () => {
    const { store, notices, clipboard } = openWorld()
    await store.copyFingerprint('fp-ana')
    expect(clipboard.copied).toEqual(['fp-ana'])
    expect(notices).toEqual([t('shareNotices.fingerprintCopied')])
    clipboard.isRefusing = true
    await store.copyFingerprint('fp-ben')
    expect(clipboard.copied).toEqual(['fp-ana'])
    expect(notices).toHaveLength(1)
  })

  it('asks main for nothing when no key is waiting to be let go', async () => {
    const { store, main } = openWorld()
    await store.removePending()
    expect(main.asked).toEqual([])
  })
})

describe("this machine's own key, from the window", () => {
  it('shows its fingerprint and the name it is handed out under', async () => {
    const { store } = openWorld()
    expect(await store.ownKey()).toEqual({ fingerprint: 'fp-own', label: 'Ana laptop' })
  })

  it('shows no fingerprint while the identity cannot be loaded', async () => {
    const { store, main } = openWorld()
    Object.assign(main, { ownFingerprint: null, ownLabel: '' })
    expect(await store.ownKey()).toEqual({ fingerprint: '', label: '' })
  })

  it('counts the keys rotated away from', async () => {
    const { store, main } = openWorld()
    main.retired = 2
    expect(await store.retiredCount()).toBe(2)
  })

  it('replaces the key and answers the new fingerprint, or null when it could not', async () => {
    const { store, main } = openWorld()
    expect(await store.rotateKey()).toBe('fp-next')
    main.rotatedTo = null
    expect(await store.rotateKey()).toBeNull()
    expect(main.asked).toEqual([['rotate'], ['rotate']])
  })

  it('destroys the retired keys', async () => {
    const { store, main } = openWorld()
    await store.destroyRetired()
    expect(main.asked).toEqual([['destroy']])
  })
})
