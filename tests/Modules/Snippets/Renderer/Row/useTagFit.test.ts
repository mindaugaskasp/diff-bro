import { afterEach, describe, expect, it, vi } from 'vitest'
import { type Ref, createApp, h, nextTick, ref } from 'vue'
import { useTagFit } from '../../../../../src/Modules/Snippets/Renderer/Row/useTagFit'
import type { TagRoom } from '../../../../../src/Modules/Snippets/Domain/Tag/TagRoom'

type Fit = ReturnType<typeof useTagFit>

interface Fitted {
  readonly fit: Fit
  readonly tags: Ref<string[]>
  readonly room: Ref<TagRoom>
  readonly resize: () => void
  readonly observed: unknown[]
  readonly unmount: () => void
  readonly isWatching: () => boolean
}

const ROOM: TagRoom = { available: 100, start: 40, gap: 0, more: 10, widths: [] }

afterEach(() => {
  vi.unstubAllGlobals()
})

function fitOver(
  ...[tags, meta = document.createElement('span'), hasObserver = true, width]: [
    string[],
    (HTMLElement | null)?,
    boolean?,
    Ref<number>?
  ]
): Fitted {
  const observed: unknown[] = []
  const watching = { resize: (): void => undefined, isOn: false }
  vi.stubGlobal('ResizeObserver', function observer(resize: () => void): object {
    watching.resize = resize
    return {
      observe: (target: unknown): void => {
        watching.isOn = true
        observed.push(target)
      },
      disconnect: (): void => {
        watching.isOn = false
      }
    }
  })
  if (!hasObserver) vi.stubGlobal('ResizeObserver', undefined)
  const shownTags = ref(tags)
  const room = ref(ROOM)
  const seen: { fit: Fit | null } = { fit: null }
  const app = createApp({
    setup(): () => unknown {
      seen.fit = useTagFit(
        {
          meta: ref(meta),
          tags: () => shownTags.value,
          signature: () => shownTags.value.join(),
          ...(width ? { width: (): number => width.value } : {})
        },
        () => ({ ...room.value, widths: shownTags.value.slice(0, 3).map(() => 20) })
      )
      return () => h('div')
    }
  })
  app.mount(document.createElement('div'))
  if (seen.fit === null) throw new Error('the composable never ran')
  return {
    fit: seen.fit,
    tags: shownTags,
    room,
    resize: (): void => {
      watching.resize()
    },
    observed,
    unmount: (): void => {
      app.unmount()
    },
    isWatching: () => watching.isOn
  }
}

const drawn = (fit: Fit): [readonly string[], number] => [fit.shown.value, fit.more.value]

describe('the tags a row draws', () => {
  it('are the ones that fit whole, the rest counted', () => {
    const { fit } = fitOver(['a', 'b', 'c', 'd'])
    expect(drawn(fit)).toEqual([['a', 'b'], 2])
  })

  it('are at most three, with no count while all of them fit', () => {
    const fitted = fitOver(['a', 'b', 'c'])
    expect(drawn(fitted.fit)).toEqual([['a', 'b', 'c'], 0])
  })

  it('are none, and no count, on a row without tags', () => {
    expect(drawn(fitOver([]).fit)).toEqual([[], 0])
  })

  it('are fitted again when the row is resized, measured with every tag drawn', async () => {
    const fitted = fitOver(['a', 'b', 'c', 'd'])
    fitted.room.value = { ...ROOM, available: 70 }
    fitted.resize()
    expect(drawn(fitted.fit)).toEqual([['a', 'b', 'c'], 1])
    await nextTick()
    expect(drawn(fitted.fit)).toEqual([['a'], 3])
  })

  it('are fitted again when what the line draws changes', async () => {
    const fitted = fitOver(['a', 'b', 'c', 'd'])
    fitted.tags.value = ['a', 'b']
    await nextTick()
    await nextTick()
    expect(drawn(fitted.fit)).toEqual([['a', 'b'], 0])
  })

  it('stop following the row once it is gone', () => {
    const fitted = fitOver(['a'])
    expect([fitted.observed.length, fitted.isWatching()]).toEqual([1, true])
    fitted.unmount()
    expect(fitted.isWatching()).toBe(false)
  })
})

describe('a row that cannot be measured', () => {
  it('draws by the three-tag rule when its line was never drawn', () => {
    const fitted = fitOver(['a', 'b', 'c', 'd'], null)
    expect([drawn(fitted.fit), fitted.observed]).toEqual([[['a', 'b', 'c'], 1], []])
  })

  it('draws by the three-tag rule where nothing reports a resize', () => {
    const fitted = fitOver(['a', 'b', 'c', 'd'], null, false)
    expect([drawn(fitted.fit), fitted.observed]).toEqual([[['a', 'b', 'c'], 1], []])
    fitted.unmount()
  })
})

describe('a row whose list measures it', () => {
  it('watches nothing itself, and fits its tags again when the list’s width changes', async () => {
    const width = ref(240)
    const fitted = fitOver(['a', 'b', 'c', 'd'], undefined, true, width)
    expect([drawn(fitted.fit), fitted.observed]).toEqual([[['a', 'b'], 2], []])
    fitted.room.value = { ...ROOM, available: 70 }
    width.value = 200
    await nextTick()
    await nextTick()
    expect(drawn(fitted.fit)).toEqual([['a'], 3])
    fitted.unmount()
  })
})
