// The one file that knows where the streamed comparison's view lives: the
// session it opens in main, the rows in view and the text kept for them.
// The suite beside it is frozen through the conversion; only these
// bindings move.
import { createPinia, setActivePinia } from 'pinia'
import { type ComputedRef, type Ref, computed, createApp, h, nextTick, ref } from 'vue'
import { useDiffStore } from '../../../src/App/Renderer/useDiffStore'
import { useStreamedDiff as legacyStreamedDiff } from '../../../src/renderer/src/composables/useStreamedDiff.js'
import { useUiStore } from '../../../src/renderer/src/stores/uiStore.js'

export interface Summary {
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
}

export interface Box {
  scrollTop: number
  clientHeight: number
  listeners: (() => void)[]
  addEventListener: (type: string, listener: () => void) => void
  removeEventListener: (type: string, listener: () => void) => void
}

export interface Row {
  readonly status: string
  readonly leftLine: number | null
  readonly rightLine: number | null
  readonly leftText: string | null
  readonly rightText: string | null
}

export interface StreamView {
  readonly window: ComputedRef<{ start: number; end: number; padTop: number; padBottom: number }>
  readonly rowHeight: ComputedRef<number>
  readonly rows: ComputedRef<Row[]>
  readonly total: ComputedRef<number>
  readonly summary: ComputedRef<Summary | null>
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

type Fields = Readonly<Record<string, unknown>>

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

function legacyOpened(answer: Opened | { error: string } | null): Fields | null {
  if (answer === null || 'error' in answer) return answer
  const { isApproximate, isTruncated, ...kept } = answer
  return { ...kept, approximate: isApproximate, truncated: isTruncated }
}

function legacyApi(desk: StreamDesk): object {
  return {
    streamOpen: async (left: string, right: string): Promise<Fields | null> => {
      desk.opens.push([left, right])
      const answer = desk.answers.length > 1 ? desk.answers.shift() : desk.answers[0]
      await desk.hold?.()
      return legacyOpened(answer ?? null)
    },
    streamLines: async (asked: StreamDesk['lineReads'][number]): Promise<Fields> => {
      desk.lineReads.push({ ...asked })
      if (desk.isLineReadBroken) return Promise.resolve({ error: 'unreadable' })
      const lines = Array.from(
        { length: asked.to - asked.from },
        (_unused, place) => `${asked.side}-${(asked.from + place).toString()}`
      )
      return Promise.resolve({ lines })
    },
    streamClose: (token: string): void => {
      desk.closed.push(token)
    }
  }
}

function summaryOf(held: Fields | null): Summary | null {
  if (!held) return null
  const { additions, deletions, approximate, leftLines, rightLines, truncated, maxLines } = held
  return {
    additions,
    deletions,
    isApproximate: approximate,
    leftLines,
    rightLines,
    isTruncated: truncated,
    maxLines
  } as Summary
}

function viewOf(box: Box): StreamView {
  const legacy = (legacyStreamedDiff as unknown as (element: Ref<Box>) => Fields)(ref(box))
  const { summary, loading, ...kept } = legacy
  return {
    ...kept,
    summary: computed(() => summaryOf((summary as Ref<Fields | null>).value)),
    isLoading: loading
  } as StreamView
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
    ...given
  }
  Reflect.set(window, 'api', legacyApi(desk))
  const store = useDiffStore()
  prepare(store)
  const box = boxOf(clientHeight)
  const held: { view?: StreamView } = {}
  const app = createApp({
    setup() {
      held.view = viewOf(box)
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
      useUiStore().diffZoom = level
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
