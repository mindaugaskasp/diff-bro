import { ImageView, type NativeImage } from 'electron'

type Lift = () => void

// A window as the cover needs it, by the members used.
export interface CoveredWindow {
  ['getContentSize'](): number[]
  isDestroyed(): boolean
  on(event: 'resize', listener: Lift): unknown
  off(event: 'resize', listener: Lift): unknown
  readonly webContents: {
    capturePage(): Promise<NativeImage>
    on(event: 'did-start-loading' | 'render-process-gone', listener: Lift): unknown
    off(event: 'did-start-loading' | 'render-process-gone', listener: Lift): unknown
  }
  readonly contentView: {
    addChildView(view: ImageView): void
    removeChildView(view: ImageView): void
  }
}

interface Hold {
  cover: ImageView | null
  readonly lift: Lift
  readonly timer: ReturnType<typeof setTimeout>
}

// Long past any strip walk: a cover nothing thaws must not outlive it.
const MOST_HELD_MS = 30_000
const HOLDS = new WeakMap<CoveredWindow, Hold>()

const PAGE_LEAVES = ['did-start-loading', 'render-process-gone'] as const

function holdOver(shown: CoveredWindow): Hold {
  const lift = (): void => {
    thawFrame(shown)
  }
  shown.on('resize', lift)
  for (const leaving of PAGE_LEAVES) shown.webContents.on(leaving, lift)
  return { cover: null, lift, timer: setTimeout(lift, MOST_HELD_MS) }
}

// A native view drawing a still picture of the page over it. It has no web
// contents, and capturePage photographs the page alone, never the cover. The
// hold is taken before the picture, so freezes that overlap lay one cover.
export async function freezeFrame(shown: CoveredWindow): Promise<void> {
  if (HOLDS.has(shown)) return
  const hold = holdOver(shown)
  HOLDS.set(shown, hold)
  const still = await shown.webContents.capturePage()
  if (HOLDS.get(shown) !== hold || shown.isDestroyed()) return
  const cover = new ImageView()
  cover.setImage(still)
  const [width, height] = shown.getContentSize()
  cover.setBounds({ x: 0, y: 0, width: Number(width), height: Number(height) })
  shown.contentView.addChildView(cover)
  hold.cover = cover
}

export function thawFrame(shown: CoveredWindow): void {
  const hold = HOLDS.get(shown)
  if (!hold) return
  HOLDS.delete(shown)
  clearTimeout(hold.timer)
  shown.off('resize', hold.lift)
  for (const leaving of PAGE_LEAVES) shown.webContents.off(leaving, hold.lift)
  if (hold.cover) shown.contentView.removeChildView(hold.cover)
}
