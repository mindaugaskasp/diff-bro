import type { Persistence } from '../../../../Shared/Ports/Persistence'
import type { Graph } from '../../Domain/Diagram/Graph'

// What drawing a diagram reaches outside the module.
export interface DiagramDesk {
  // Whether the app's own theme is a dark one.
  readonly isDarkApp: () => boolean
  // A source as an SVG in a mode; it rejects for a source that does not
  // parse.
  readonly draw: (code: string, mode: string) => Promise<string>
  // A source as a graph: a fault for what does not parse, null for a kind
  // of diagram with no graph.
  readonly model: (text: unknown) => Promise<Graph | { error: string } | null>
  // Whether the app's window fills the screen.
  readonly isFullScreen: () => boolean
  // Where the height of the preview is kept between sessions.
  readonly persistence: Persistence
}
