// The one file that knows where the streamed comparison's view lives: the
// session it opens in main, the rows in view and the text kept for them.
// The suite beside it is frozen through the conversion; only these
// bindings move.
import { createPinia, setActivePinia } from 'pinia'
import { type ComputedRef, type Ref, createApp, h, nextTick, ref } from 'vue'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import type { StreamClient } from '../../../src/Modules/Comparison/Contract/StreamClient'
import { useStreamedDiff } from '../../../src/Modules/Comparison/Renderer/StreamedDiff/useStreamedDiff'
import { err } from '../../../src/Shared/Kernel/err'
import { ok } from '../../../src/Shared/Kernel/ok'

interface Summary {
  readonly additions: number
  readonly deletions: number
  readonly isApproximate: boolean
  readonly leftLines: number
  readonly rightLines: number
  readonly isTruncated: boolean
  readonly maxLines: number
}

// What main answers an open with.
export type Opened = Summary & { readonly token: string; readonly runs: Int32Array }

export interface StreamDesk {
  // One answer an open, in order; the last answers every open after it.
  // Null is main saying nothing at all.
  answers: (Opened | { error: string } | null)[]
  readonly opens: [string, string][]
  readonly lineReads: { token: string; side: string; from: number; to: number }[]
  readonly closed: string[]
  isLineReadBroken: boolean
  // What every open waits for before it answers.
  hold: (() => Promise<void>) | null
  // What every read of lines waits for, and whether a line's text names
  // the session it was read by.
  holdLines: (() => Promise<void>) | null
  isTextTokened: boolean
}

interface Box {
  scrollTop: number
  clientHeight: number
  listeners: (() => void)[]
  addEventListener: (type: string, listener: () => void) => void
  removeEventListener: (type: string, listener: () => void) => void
}

interface Row {
  readonly status: string
  readonly leftLine: number | null
  readonly rightLine: number | null
  readonly leftText: string | null
  readonly rightText: string | null
}

interface StreamView {
  readonly window: ComputedRef<{ start: number; end: number; padTop: number; padBottom: number }>
  readonly rowHeight: ComputedRef<number>
  readonly rows: ComputedRef<Row[]>
  readonly total: ComputedRef<number>
  readonly summary: Ref<Summary | null>
  readonly error: Ref<string | null>
  readonly isLoading: Ref<boolean>
}

type Store = ReturnType<typeof useDiffStore>

export interface Stream {
  readonly view: StreamView
  readonly store: Store
  readonly desk: StreamDesk
  readonly box: Box
  setZoom: (level: number) => void
  scrollTo: (top: number) => Promise<void>
  unmount: () => void
}

// Everything asked of main and every watcher it wakes, run to the end.
export async function settle(): Promise<void> {
  for (let turn = 0; turn < 40; turn += 1) await nextTick()
}

function boxOf(clientHeight: number): Box {
  const box: Box = {
    scrollTop: 0,
    clientHeight,
    listeners: [],
    addEventListener: (_type, listener): void => {
      box.listeners.push(listener)
    },
    removeEventListener: (_type, listener): void => {
      box.listeners = box.listeners.filter((kept) => kept !== listener)
    }
  }
  return box
}

type Asked = StreamDesk['lineReads'][number]

function streamsOver(desk: StreamDesk): StreamClient {
  return {
    openStream: async ({ leftPath, rightPath }): ReturnType<StreamClient['openStream']> => {
      desk.opens.push([String(leftPath), String(rightPath)])
      const answer = desk.answers.length > 1 ? desk.answers.shift() : desk.answers[0]
      await desk.hold?.()
      if (!answer) return err('unreadable')
      if ('error' in answer) return err(answer.error as 'unreadable')
      return ok({ ...answer, runs: Int32Array.from(answer.runs) })
    },
    streamedLines: async (request): ReturnType<StreamClient['streamedLines']> => {
      const asked = request as Asked
      desk.lineReads.push({ ...asked })
      await desk.holdLines?.()
      if (desk.isLineReadBroken) return err('unreadable')
      const session = desk.isTextTokened ? `${asked.token}:` : ''
      return ok(
        Array.from(
          { length: asked.to - asked.from },
          (_unused, place) => `${session}${asked.side}-${(asked.from + place).toString()}`
        )
      )
    },
    closeStream: async ({ token }): ReturnType<StreamClient['closeStream']> => {
      desk.closed.push(String(token))
      return Promise.resolve(ok(null))
    }
  }
}

// A streamed view in a component of its own, over a scripted main. The
// sides are given to the store before or after; the box is as tall as
// asked.
export function openStreamView(
  given: Partial<StreamDesk> = {},
  clientHeight = 360,
  prepare: (store: Store) => void = () => undefined
): Stream {
  setActivePinia(createPinia())
  localStorage.clear()
  const desk: StreamDesk = {
    answers: [],
    opens: [],
    lineReads: [],
    closed: [],
    isLineReadBroken: false,
    hold: null,
    holdLines: null,
    isTextTokened: false,
    ...given
  }
  const store = useDiffStore()
  prepare(store)
  const box = boxOf(clientHeight)
  const zoom = ref(1)
  const held: { view?: StreamView } = {}
  const app = createApp({
    setup() {
      held.view = useStreamedDiff(ref(box as unknown as Element), {
        comparison: () => store,
        zoom: () => zoom.value,
        streams: streamsOver(desk)
      })
      return (): unknown => h('div')
    }
  })
  const host = document.createElement('div')
  app.mount(host)
  if (!held.view) throw new Error('the view was not set up')
  return {
    view: held.view,
    store,
    desk,
    box,
    setZoom: (level): void => {
      zoom.value = level
    },
    scrollTo: async (top): Promise<void> => {
      Object.assign(box, { scrollTop: top })
      for (const listener of box.listeners) listener()
      await settle()
    },
    unmount: (): void => {
      app.unmount()
    }
  }
}
