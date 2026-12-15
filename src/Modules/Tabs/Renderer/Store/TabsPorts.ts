import type { TabSnapshot } from '../../Domain/Tab/TabSnapshot'

interface SessionBox {
  readonly ['iv']: string
  readonly ['data']: string
}

// The comparison on screen: the document of the tab in front.
export interface TabDocument {
  snapshot: () => TabSnapshot
  restore: (snapshot: TabSnapshot) => void
  isSaved: () => boolean
  markSaved: (isSaved: boolean) => void
  showPasteInputs: () => void
  // Told once it has been cleared, and before a file or text is brought
  // into it.
  onCleared: (listener: () => void) => void
  onLoading: (listener: () => void) => void
}

export interface TabsPorts {
  readonly document: TabDocument
  readonly notify: (text: string) => void
  // How far down the view on screen is scrolled.
  readonly scrollTop: () => number
  // A tab holding a saved comparison is that comparison: its name follows.
  readonly renameEntry: (entryId: string, name: string) => void
  readonly settings: {
    shouldCloseOldest: () => boolean
    shouldRestoreSession: () => boolean
    setRestoreSession: (isOn: boolean) => void
  }
  readonly vault: {
    // Null where the key cannot be had.
    seal: (text: string, aad: string) => Promise<SessionBox | null>
    // Null where the key cannot be had; a text of null is a box that does
    // not open.
    open: (box: SessionBox, aad: string) => Promise<{ readonly text: string | null } | null>
  }
  readonly storage: {
    storedText: () => unknown
    store: (text: string) => void
  }
}
