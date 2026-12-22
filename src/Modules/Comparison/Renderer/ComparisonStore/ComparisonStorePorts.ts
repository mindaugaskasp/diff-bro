import type { AdapterPort } from './AdapterPort'
import type { FilePort } from './FilePort'
import type { FormatPort } from './FormatPort'
import type { LibraryPort } from './LibraryPort'
import type { OutletPort } from './OutletPort'
import type { SemanticPort } from './SemanticPort'

export interface ComparisonStorePorts {
  readonly files: FilePort
  readonly outlet: OutletPort
  readonly adapters: AdapterPort
  readonly semantics: SemanticPort
  readonly formatter: FormatPort
  readonly library: LibraryPort
}
