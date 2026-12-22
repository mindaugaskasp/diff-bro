import type { Persistence } from '../../../../Shared/Ports/Persistence'
import type { SnippetsClient } from '../../Contract/SnippetsClient'
import type { Cipher } from './Cipher'
import type { SnippetDesk } from './SnippetDesk'

export interface SnippetStorePorts {
  readonly client: SnippetsClient
  readonly cipher: Cipher
  readonly persistence: Persistence
  readonly desk: SnippetDesk
}
