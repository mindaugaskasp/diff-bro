import type { Span } from '../Domain/Pane/Span'
import type { Region } from '../Domain/Region/Region'

export interface MergeState {
  isOpen: boolean
  fileName: string
  position: number
  total: number
  // The branches the two sides come from; empty when git cannot name them.
  oursName: string
  theirsName: string
  // The editable middle pane, free of markers from the moment it opens.
  merged: string
  // Where each region opens: the panes anchor their decorations here.
  regionSpans: Span[]
  ours: string
  theirs: string
  ancestor: string | null
  regions: Region[]
  error: '' | 'unreadable' | 'write-failed'
  hasMixedEndings: boolean
  isSaved: boolean
  // The region the reader is on.
  at: number
}
