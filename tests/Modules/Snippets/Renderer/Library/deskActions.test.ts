import { describe, expect, it } from 'vitest'
import { openLibraryWorld } from '../libraryWorld'

describe('asking to export one tag', () => {
  it('opens the export passphrase dialog on that tag', () => {
    const { store } = openLibraryWorld()
    store.askExport({ tag: 'ops' })
    expect(store.pendingExport).toEqual({ tag: 'ops' })
  })
})
