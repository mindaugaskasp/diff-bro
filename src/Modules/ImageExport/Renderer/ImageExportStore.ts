import type { StoreDefinition } from 'pinia'

export interface Taken {
  readonly previewUrl: string
  readonly width: number
  readonly height: number
  // The view ran past the most a picture may be tall.
  readonly isTruncated?: boolean | undefined
  // Whole screens of columns the picture could not reach.
  readonly hiddenColumns: number
}

// A finished picture, for as long as its preview is open.
export interface Picture extends Taken {
  // The saved comparison or the snippet it is of; null for what was on
  // screen.
  readonly id: string | null
  readonly name: string
  readonly subject: 'diff' | 'snippet' | 'diagram'
}

// A snippet on the stage over the column, for one shot.
export interface SnippetStage {
  readonly name: string
  readonly language: string
  readonly code: string
  isReady: boolean
  hasFailed: boolean
}

export interface ImageExportState {
  picture: Picture | null
  snippetStage: SnippetStage | null
  // The shutter is open: the app stays out of its own picture.
  isCapturing: boolean
  // Past the first strip of a tall picture: the panes are named once.
  isCapturingTail: boolean
  // The last copy reached the clipboard.
  isCopied: boolean
}

export interface ShotRequest {
  // The part of the view to take; the whole of it without.
  readonly band?: { readonly top: number; readonly bottom: number } | null
  // What is on screen was just replaced and has yet to be drawn.
  readonly shouldAwaitRedraw?: boolean
}

export interface ImageExportActions {
  canExport: () => boolean
  // The shutter: null where no picture could be taken.
  shoot: (asked?: ShotRequest) => Promise<Taken | null>
  exportSaved: (id: string) => Promise<void>
  exportCurrent: () => Promise<void>
  exportSnippet: (id: string) => Promise<void>
  markStagePainted: () => void
  markStageFailed: () => void
  copy: () => Promise<void>
  save: () => Promise<void>
  close: () => void
}

export type ImageExportSelf = ImageExportState & ImageExportActions
export type ImageExportStoreDefinition = StoreDefinition<
  'imageExport',
  ImageExportState,
  Record<string, never>,
  ImageExportActions
>
export type ImageExportStore = ReturnType<ImageExportStoreDefinition>
