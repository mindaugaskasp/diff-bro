import type { LoadedSide } from './LoadedSide'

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
