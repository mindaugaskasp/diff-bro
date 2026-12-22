import { defineStore } from 'pinia'
import { deskActions } from './deskActions'
import { entryActions } from '../Entry/entryActions'
import { fileActions } from '../SnippetFile/fileActions'
import { keptLibrary } from './keptLibrary'
import { markActions } from '../Row/markActions'
import { readerActions } from './readerActions'
import type { SnippetState, SnippetStoreDefinition } from './SnippetStore'
import { tagActions } from '../Tag/tagActions'
import type { SnippetStorePorts } from './SnippetStorePorts'

// A personal library of text that does not expire, sealed at rest with the
// vault key, which is main's. It is organised by tags, which are plain and
// outside the binding, so retagging never seals again.
export function createSnippetStore(ports: SnippetStorePorts): SnippetStoreDefinition {
  return defineStore('snippets', {
    state: (): SnippetState => ({
      ...keptLibrary(ports),
      pendingExport: null,
      isImportPending: false,
      editingSnippet: null,
      pendingFill: null,
      pendingDelete: null,
      keyError: null
    }),
    actions: {
      ...readerActions(ports),
      ...entryActions(ports),
      ...markActions(),
      ...tagActions(ports),
      ...deskActions(ports),
      ...fileActions(ports)
    }
  })
}
