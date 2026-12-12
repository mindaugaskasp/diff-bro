import { describe, expect, it } from 'vitest'
import { openWorld } from './storeWorld'

const BEN = { fingerprint: 'fp-ben', label: 'Ben', email: null }

describe('what the dialogs open and close', () => {
  it('opens and closes the dialog a key is named in', () => {
    const { store } = openWorld()
    store.openKeyDialog()
    expect(store.isKeyDialogOpen).toBe(true)
    store.closeKeyDialog()
    expect(store.isKeyDialogOpen).toBe(false)
  })

  it('opens and closes the dialog a key is replaced in', () => {
    const { store } = openWorld()
    store.openRotate()
    expect(store.isRotateOpen).toBe(true)
    store.closeRotate()
    expect(store.isRotateOpen).toBe(false)
  })

  it('stops marking the key just added once the list of keys is closed', () => {
    const { store } = openWorld()
    store.openTrusted()
    store.$patch({ lastAdded: 'fp-ben' })
    expect(store.isTrustedOpen).toBe(true)
    store.closeTrusted()
    expect([store.isTrustedOpen, store.lastAdded]).toEqual([false, null])
  })

  it('asks before a key is let go, and forgets the ask when it is cancelled', () => {
    const { store, main } = openWorld()
    store.askRemoval(BEN)
    expect(store.pendingRemoval).toEqual(BEN)
    store.cancelRemoval()
    expect(store.pendingRemoval).toBeNull()
    expect(main.asked).toEqual([])
  })
})
