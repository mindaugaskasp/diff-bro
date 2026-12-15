import { defineStore } from 'pinia'
import { arrivalActions } from './arrivalActions'
import { dialogActions } from './dialogActions'
import { emailActions } from './emailActions'
import { handoutActions } from './handoutActions'
import { networkActions } from './networkActions'
import { offerActions } from './offerActions'
import { shareActions } from './shareActions'
import type { SharingState, SharingStoreDefinition, SharingStorePorts } from './SharingStore'
import { trustActions } from './trustActions'

// Sending a diff to someone, and trusting the keys that make it possible.
// The sealing is main's: nothing here touches key material, and nothing here
// decides who a file is sealed for beyond passing on the fingerprints picked.
export function createSharingStore(ports: SharingStorePorts): SharingStoreDefinition {
  return defineStore('share', {
    state: (): SharingState => ({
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
    }),
    actions: {
      ...shareActions(ports),
      ...emailActions(ports),
      ...arrivalActions(ports),
      ...networkActions(ports),
      ...handoutActions(ports),
      ...offerActions(ports),
      ...trustActions(ports),
      ...dialogActions()
    }
  })
}
