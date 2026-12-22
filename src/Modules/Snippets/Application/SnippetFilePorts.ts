import type { SnippetDesk } from './Ports/SnippetDesk'
import type { SnippetFileStore } from './Ports/SnippetFileStore'
import type { SnippetSealing } from './Ports/SnippetSealing'

export interface SnippetFilePorts {
  readonly desk: SnippetDesk
  readonly files: SnippetFileStore
  readonly sealing: SnippetSealing
  readonly translate: (key: string) => string
}
