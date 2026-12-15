import type { SnippetFilePorts } from '../Application/SnippetFileService'

// What the module is lent: the dialogs, the Sharing module's sealing, and
// the catalogue.
export type SnippetPorts = Omit<SnippetFilePorts, 'files'>
