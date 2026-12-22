import type { ImageClient } from '../Contract/ImageClient'
import type { CapturePage } from './CapturePage'
import type { FrameSource } from './FrameSource'

// The comparison on screen, by what a picture asks of it.
interface PhotographedComparison {
  // Two sides are loaded, and no pasted text is still being typed.
  readonly isOnScreen: () => boolean
  readonly sideNames: () => [string, string]
  // Counts each time what is on screen is drawn afresh.
  readonly revision: () => number
  readonly isStreamed: () => boolean
  // Shows a saved comparison in place of what is on screen, and answers
  // with what puts that back as it was.
  readonly showSaved: (payload: unknown) => () => void
}

interface PhotographedSnippet {
  readonly name: string
  readonly language: string
  // Its text must never be drawn.
  readonly isSecret: boolean
}

// What the pictures a window asks for reach outside the module.
export interface ImageExportPorts {
  readonly comparison: () => PhotographedComparison
  readonly savedDiffs: {
    readonly nameOf: (id: string) => string | null
    // Known from its row, with nothing read.
    readonly isExpired: (id: string) => boolean
    // Null for one that has expired or no longer opens.
    readonly load: (id: string) => Promise<unknown>
  }
  readonly snippets: {
    readonly entryOf: (id: string) => PhotographedSnippet | null
    readonly load: (id: string) => Promise<string | null>
  }
  readonly settings: {
    readonly isShutterOn: () => boolean
    // The most a picture may be tall, in pixels of the screen.
    readonly maxHeight: () => number
  }
  readonly camera: ImageClient
  readonly page: () => CapturePage
  readonly frames: () => FrameSource
  readonly notify: (text: string) => void
}
