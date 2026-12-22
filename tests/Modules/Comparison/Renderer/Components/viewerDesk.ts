import type { StreamClient } from '../../../../../src/Modules/Comparison/Contract/StreamClient'
import type { Graph } from '../../../../../src/Modules/Comparison/Domain/Diagram/Graph'
import type { DiagramDesk } from '../../../../../src/Modules/Comparison/Renderer/Diagram/DiagramDesk'
import type {
  DiffEditor,
  EditorSide
} from '../../../../../src/Modules/Comparison/Renderer/Viewer/DiffEditor'
import type { ViewerDesk } from '../../../../../src/Modules/Comparison/Renderer/Viewer/ViewerDesk'
import { err } from '../../../../../src/Shared/Kernel/err'
import { ok } from '../../../../../src/Shared/Kernel/ok'
import { openComparison } from '../../../../Characterisation/Comparison/storeSubject'
import type { LineChange } from '../../../../../src/Modules/Comparison/Domain/Toolbar/LineChange'
import type { EditorView } from '../../../../../src/Modules/Comparison/Renderer/Viewer/EditorView'

type Opened = Extract<Awaited<ReturnType<StreamClient['openStream']>>, { ok: true }>['value']
type Store = ReturnType<typeof openComparison>['typed']
type Drawing = (code: string, mode: string) => Promise<string>
type Modelling = (text: unknown) => Promise<Graph | { error: string } | null>

// What the editor was asked to do, and a way to answer as it would.
class EditorLog {
  public readonly shown: (readonly [EditorSide, EditorSide])[] = []
  public readonly views: EditorView[] = []
  public readonly visibility: boolean[] = []
  #disposals = 0
  public readonly visited: number[] = []
  #listener: ((changes: readonly LineChange[] | null) => void) | null = null
  #cursor: ((line: number) => void) | null = null

  public editor(view: EditorView): DiffEditor {
    this.views.push(view)
    return {
      show: (left, right): void => {
        this.shown.push([left, right])
      },
      setView: (next): void => {
        this.views.push(next)
      },
      setShown: (isShown): void => {
        this.visibility.push(isShown)
      },
      onDiff: (listener): void => {
        this.#listener = listener
      },
      onCursor: (listener): void => {
        this.#cursor = listener
      },
      goToLine: (line): void => {
        this.visited.push(line)
        this.moveCursor(line)
      },
      dispose: (): void => {
        this.#disposals += 1
      }
    }
  }

  public moveCursor(line: number): void {
    this.#cursor?.(line)
  }

  public report(changes: readonly LineChange[] | null): void {
    this.#listener?.(changes)
  }

  public disposalCount(): number {
    return this.#disposals
  }
}

export interface DeskScript {
  readonly opened?: Opened | 'not-permitted' | 'unreadable'
  readonly draw?: Drawing
  readonly model?: Modelling
  readonly isDarkApp?: boolean
  readonly isFullScreen?: boolean
  readonly kept?: Map<string, unknown>
}

export interface Desk {
  readonly desk: ViewerDesk
  readonly store: Store
  readonly editors: EditorLog
  readonly captured: unknown[]
}

function streamsFor(script: DeskScript): StreamClient {
  return {
    openStream: async (): ReturnType<StreamClient['openStream']> => {
      const opened = script.opened ?? 'unreadable'
      return Promise.resolve(typeof opened === 'string' ? err(opened) : ok(opened))
    },
    streamedLines: async (asked): ReturnType<StreamClient['streamedLines']> => {
      const first = Number(asked.from)
      const lines = Array.from(
        { length: Number(asked.to) - first },
        (_unused, place) => `${String(asked.side)} ${String(first + place)}`
      )
      return Promise.resolve(ok(lines))
    },
    closeStream: async () => Promise.resolve(ok(null))
  }
}

export function diagramsFor(script: DeskScript): DiagramDesk {
  const kept = script.kept ?? new Map<string, unknown>()
  return {
    isDarkApp: () => script.isDarkApp === true,
    draw: script.draw ?? (async (): Promise<string> => Promise.resolve('<svg></svg>')),
    model: script.model ?? (async (): Promise<null> => Promise.resolve(null)),
    isFullScreen: () => script.isFullScreen === true,
    persistence: {
      restore: (name) => kept.get(name) ?? null,
      persist: (name, state): void => {
        kept.set(name, state)
      }
    }
  }
}

// A viewer's desk over the module's own comparison store, a scripted main and a
// recording editor.
export function openDesk(script: DeskScript = {}): Desk {
  const { typed: store } = openComparison()
  const editors = new EditorLog()
  const captured: unknown[] = []
  const desk: ViewerDesk = {
    comparison: () => store,
    zoom: () => 1,
    captureRegion: (box): void => {
      captured.push(box)
    },
    streams: streamsFor(script),
    diagrams: diagramsFor(script),
    diffWorkbench: () => ({ open: (_host, view) => editors.editor(view) })
  }
  return { desk, store, editors, captured }
}
