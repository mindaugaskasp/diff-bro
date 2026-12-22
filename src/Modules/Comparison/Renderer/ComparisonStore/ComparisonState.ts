import type { ChangeStepRequest } from '../../../../Shared/Ports/ChangeStepRequest'
import type { LoadedFile } from '../../Domain/Adapter/ComparisonAdapter'

// A side as it was loaded, or what main said in place of one.
export interface LoadedSide extends LoadedFile {
  readonly name: string
  readonly path?: string | null | undefined
  readonly content?: unknown
  readonly sheets?: unknown
  // Why main could not serve the file, and its wording where it has one.
  readonly error?: string | undefined
  readonly message?: string | undefined
  // The snippet a side came from.
  readonly snippetId?: string | undefined
  // The app reformatted it: what the file held then is kept beside it, as
  // what a change on disk is measured against.
  readonly ['edited']?: boolean | undefined
  readonly diskContent?: unknown
}

// A file in a pasted side. One carried over from the comparison is kept
// whole, so it compares linked to its snippet or its place on disk.
export interface PasteFile extends LoadedSide {
  readonly isCarried?: boolean | undefined
}

// A path still to be read, or a file main has read already.
export type SideSource = string | LoadedSide

export type SideName = 'left' | 'right'

interface PendingPick {
  readonly side: SideName
  readonly file: LoadedSide
}

// What a saved diff holds, under the names a saved file keeps them by.
export interface ComparisonSnapshot {
  readonly mode?: string | undefined
  readonly left?: LoadedSide | null | undefined
  readonly right?: LoadedSide | null | undefined
  readonly pasteLeft?: string | undefined
  readonly pasteRight?: string | undefined
  readonly pasteLeftFile?: LoadedSide | null | undefined
  readonly pasteRightFile?: LoadedSide | null | undefined
  readonly pasteLeftName?: string | undefined
  readonly pasteRightName?: string | undefined
  readonly ['renderSideBySide']?: boolean | undefined
  readonly ['ignoreTrimWhitespace']?: boolean | undefined
  readonly ['semanticView']?: boolean | undefined
}

// The flags keep the names saved diffs and the views not yet converted
// know them by.
export interface ComparisonState {
  left: LoadedSide | null
  right: LoadedSide | null
  ['renderSideBySide']: boolean
  // The diagram view shows what changed and a ring of context.
  ['diagramFocus']: boolean
  // The two sides are compared as what they are, where both parse.
  ['semanticView']: boolean
  // The tree shows its unchanged rows too.
  ['structureShowAll']: boolean
  ['ignoreTrimWhitespace']: boolean
  // 'files' shows the comparison, 'paste' the two inputs.
  mode: string
  pasteLeft: string
  pasteRight: string
  // A pasted side may hold a dropped file in place of typed text.
  pasteLeftFile: PasteFile | null
  pasteRightFile: PasteFile | null
  // What each pasted side is called; empty means its placeholder.
  pasteLeftName: string
  pasteRightName: string
  // From the text editor; null until it has compared.
  stats: { additions: number; deletions: number } | null
  notice: string | null
  // A file moved under the comparison: a label of its own, not a notice.
  diskNotice: string | null
  // The refusal of the command line when every tab is in use, and every
  // file it has covered since it was dismissed.
  cliBlocked: unknown
  blockedFiles: unknown[]
  ['showSaveDialog']: boolean
  // What waits on "replace this comparison?", and what waits on a save
  // first.
  pendingReplace: SideSource[] | null
  replaceAfterSave: SideSource[] | null
  pendingPick: PendingPick | null
  pickAfterSave: PendingPick | null
  // The side a file is asked for, and the side main has begun to read it for.
  openingSide: SideName | null
  readingSide: SideName | null
  // Saved, or opened from a saved diff, and unchanged since: replacing it
  // loses nothing.
  ['diffSaved']: boolean
  // Raised by the text viewer each time its diff is drawn.
  diffRevision: number
  // Asked of the viewer on screen.
  changeStep: ChangeStepRequest | null
  // The content each side held when its offer to format was dismissed.
  dismissedFormatHint: { left: unknown; right: unknown }
}
