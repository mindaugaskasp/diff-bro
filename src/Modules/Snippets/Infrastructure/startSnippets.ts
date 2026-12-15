import type { Route } from '../../../Shared/Ipc/route'
import { SnippetFileService } from '../Application/SnippetFileService'
import { snippetFileStore } from './snippetFileStore'
import type { SnippetPorts } from './SnippetPorts'
import { snippetRoutes } from './snippetRoutes'

export interface SnippetsModule {
  readonly routes: Route[]
}

// The snippet library's side of main: its file, exported and imported.
export function startSnippets(ports: SnippetPorts): SnippetsModule {
  const files = new SnippetFileService({ ...ports, files: snippetFileStore })
  return { routes: snippetRoutes(files) }
}
