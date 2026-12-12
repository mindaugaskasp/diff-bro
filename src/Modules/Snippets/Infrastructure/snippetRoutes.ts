import { type Route, route } from '../../../Shared/Ipc/route'
import type { SnippetFileService } from '../Application/SnippetFileService'
import { exportSnippetsChannel } from '../Contract/ExportSnippetsChannel'
import { importSnippetsChannel } from '../Contract/ImportSnippetsChannel'

export function snippetRoutes(files: SnippetFileService): Route[] {
  return [
    route(exportSnippetsChannel, (asked) => files.exportBundle(asked)),
    route(importSnippetsChannel, ({ passphrase }) => files.importBundle(passphrase))
  ]
}
