import type { ModuleApi } from '../composePreload'

type WorkspaceApi = Pick<
  ModuleApi,
  | 'cancelMerge'
  | 'conflictRows'
  | 'endMergeWalk'
  | 'gitToolStatus'
  | 'openConflict'
  | 'registerGitTool'
  | 'saveMerge'
  | 'takeConflictSide'
  | 'unregisterGitTool'
  | 'openStream'
  | 'streamedLines'
  | 'closeStream'
  | 'hashText'
  | 'hashFile'
  | 'exportSnippets'
  | 'importSnippets'
  | 'sealText'
  | 'openText'
  | 'mailHandoff'
>

// A merge git is waiting on, the streamed comparison, digests, the snippets
// archive and the vault's text cipher. A file is never named from here: text,
// a row's index, a session's token.
export function workspaceApi(modules: ModuleApi): WorkspaceApi {
  return {
    cancelMerge: modules.cancelMerge,
    conflictRows: modules.conflictRows,
    endMergeWalk: modules.endMergeWalk,
    gitToolStatus: modules.gitToolStatus,
    openConflict: modules.openConflict,
    registerGitTool: modules.registerGitTool,
    saveMerge: modules.saveMerge,
    takeConflictSide: modules.takeConflictSide,
    unregisterGitTool: modules.unregisterGitTool,
    openStream: modules.openStream,
    streamedLines: modules.streamedLines,
    closeStream: modules.closeStream,
    hashText: modules.hashText,
    hashFile: modules.hashFile,
    exportSnippets: modules.exportSnippets,
    importSnippets: modules.importSnippets,
    sealText: modules.sealText,
    openText: modules.openText,
    mailHandoff: modules.mailHandoff
  }
}
