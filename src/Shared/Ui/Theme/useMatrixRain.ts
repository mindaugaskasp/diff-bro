import { type Ref, onBeforeUnmount, onMounted } from 'vue'
import { RainClock } from './RainClock'
import { RainField } from './RainField'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

type Mode = 'falling' | 'still' | 'paused'

// A window that cannot be asked, as a test's may be, has motion.
function motionQuery(): MediaQueryList | null {
  const media: unknown = Reflect.get(window, 'matchMedia')
  return typeof media === 'function' ? window.matchMedia(REDUCED_MOTION) : null
}

// Falls only while someone can see it: the window shown and focused, the
// canvas on screen, and motion not reduced, which stills it instead.
class RainWatch {
  private mode: Mode = 'paused'
  private isBlurred = false
  private isOffScreen = false
  private readonly clock: RainClock
  private readonly motion = motionQuery()

  public constructor(private readonly field: RainField) {
    this.clock = new RainClock(field)
  }

  public readonly follow = (): void => {
    const mode = this.modeNow()
    if (mode === this.mode) return
    this.clock.stop()
    this.mode = mode
    if (mode === 'still') this.field.drawStill()
    if (mode === 'falling') this.clock.start()
  }

  public readonly redrawAfterResize = (): void => {
    if (this.mode !== 'falling') this.field.drawStill()
  }

  public readonly seen = (entries: readonly IntersectionObserverEntry[]): void => {
    this.isOffScreen = entries.every((entry) => !entry.isIntersecting)
    this.follow()
  }

  public listen(): void {
    window.addEventListener('blur', this.onBlur)
    window.addEventListener('focus', this.onFocus)
    document.addEventListener('visibilitychange', this.follow)
    this.motion?.addEventListener('change', this.follow)
    this.follow()
  }

  public stop(): void {
    this.clock.stop()
    window.removeEventListener('blur', this.onBlur)
    window.removeEventListener('focus', this.onFocus)
    document.removeEventListener('visibilitychange', this.follow)
    this.motion?.removeEventListener('change', this.follow)
  }

  private readonly onBlur = (): void => {
    this.isBlurred = true
    this.follow()
  }

  private readonly onFocus = (): void => {
    this.isBlurred = false
    this.follow()
  }

  private modeNow(): Mode {
    if (this.motion?.matches === true) return 'still'
    const isSeen = document.visibilityState !== 'hidden' && !this.isBlurred && !this.isOffScreen
    return isSeen ? 'falling' : 'paused'
  }
}

function startRain(canvas: HTMLCanvasElement, isFilling: boolean): () => void {
  const context = canvas.getContext('2d')
  const parent = canvas.parentElement
  if (!context || !parent) return () => undefined
  const field = new RainField(context, isFilling ? 16 : 11)
  const fit = (): void => {
    field.resize(canvas, { width: parent.clientWidth, height: parent.clientHeight })
  }
  field.takePalette(getComputedStyle(document.documentElement))
  fit()
  const watch = new RainWatch(field)
  const resizing = new ResizeObserver(() => {
    fit()
    watch.redrawAfterResize()
  })
  const sighting = new IntersectionObserver(watch.seen)
  resizing.observe(parent)
  sighting.observe(canvas)
  watch.listen()
  return () => {
    watch.stop()
    resizing.disconnect()
    sighting.disconnect()
  }
}

// Falling glyphs behind the Matrix theme, thirty steps a second.
export function useMatrixRain(
  canvas: Readonly<Ref<HTMLCanvasElement | null>>,
  props: { readonly ['fill']: boolean }
): void {
  const running = { stop: (): void => undefined }
  onMounted(() => {
    if (canvas.value) running.stop = startRain(canvas.value, props.fill)
  })
  onBeforeUnmount(() => {
    running.stop()
  })
}
