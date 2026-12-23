import { describe, expect, it } from 'vitest'
import { settingsStoreOver } from './Components/settingsStoreOver'

describe('the tab column, as the settings keep it', () => {
  it('opens on the strip across the top at 200 pixels, whatever the file says', () => {
    const { store } = settingsStoreOver({ tabPlacement: 'under', tabColumnWidth: 'wide' })
    expect([store.tabPlacement, store.tabColumnWidth]).toEqual(['top', 200])
  })

  it('keeps a placement the app has, and puts any other back to the top', () => {
    const { store, written } = settingsStoreOver()
    store.setTabPlacement('left')
    expect(written()).toMatchObject({ tabPlacement: 'left' })
    store.setTabPlacement('middle')
    expect(store.tabPlacement).toBe('top')
  })

  it('keeps a document layout the app has, and puts any other back to the page', () => {
    const { store, written } = settingsStoreOver()
    store.setDocumentLayout('column')
    expect(written()).toMatchObject({ documentLayout: 'column' })
    store.setDocumentLayout('poster')
    expect(store.documentLayout).toBe('page')
  })

  it('keeps the column’s width in range, and its default for none', () => {
    const { store, written } = settingsStoreOver()
    store.setTabColumnWidth(900)
    expect(written()).toMatchObject({ tabColumnWidth: 360 })
    store.setTabColumnWidth(null)
    expect(store.tabColumnWidth).toBe(200)
  })
})
