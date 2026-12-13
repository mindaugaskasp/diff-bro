import { type Ref, onBeforeUnmount, onMounted } from 'vue'
import { RainField } from './RainField'

// A window that cannot be asked, as a test's may be, has motion.
function isMotionReduced(): boolean {
  const media: unknown = Reflect.get(window, 'matchMedia')
  if (typeof media !== 'function') return false
  const answer: unknown = Reflect.apply(media, window, ['(prefers-reduced-motion: reduce)'])
  return typeof answer === 'object' && answer !== null && Reflect.get(answer, 'matches') === true
}

function startRain(canvas: HTMLCanvasElement, isFilling: boolean): () => void {
  const context = canvas.getContext('2d')
  const parent = canvas.parentElement
  if (!context || !parent) return () => undefined
  const field = new RainField(context, isFilling ? 16 : 11)
  const resize = (): void => {
    field.resize(canvas, { width: parent.clientWidth, height: parent.clientHeight })
  }
  field.takePalette(getComputedStyle(document.documentElement))
  resize()
  const isStill = isMotionReduced()
  const frame = { id: 0 }
  const observer = new ResizeObserver(() => {
    resize()
    if (isStill) field.drawStill()
  })
  observer.observe(parent)
  const step = (time: number): void => {
    field.step(time)
    frame.id = requestAnimationFrame(step)
  }
  if (isStill) field.drawStill()
  else frame.id = requestAnimationFrame(step)
  return () => {
    cancelAnimationFrame(frame.id)
    observer.disconnect()
  }
}

// Falling glyphs behind the Matrix theme, still where motion is reduced.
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
