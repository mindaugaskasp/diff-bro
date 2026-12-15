import { type Ref, nextTick, ref } from 'vue'
import { tooltipStyle } from './tooltipStyle'

const DELAY_MS = 300
// Running the pointer along a row of controls: the next tip needs no pause.
const WARM_MS = 400

const anchorOf = (moved: Event): Element | null => {
  const closest: unknown = Reflect.get(Object(moved.target), 'closest')
  const anchor: unknown =
    typeof closest === 'function' ? Reflect.apply(closest, moved.target, ['[data-tip]']) : null
  return anchor instanceof Element ? anchor : null
}

// The one tooltip of the window: what it says, where, and when.
export class WindowTooltip {
  public readonly text = ref('')
  public readonly style: Ref<{ left: string; top: string } | null> = ref(null)
  private bubble: Element | null = null
  private timer = 0
  private warmUntil = 0

  public holdBubble(bubble: unknown): void {
    this.bubble = bubble instanceof Element ? bubble : null
  }

  // Acting on a control: the tip has served, and the next waits its pause.
  public hide(): void {
    window.clearTimeout(this.timer)
    this.warmUntil = 0
    this.text.value = ''
  }

  public onOver(moved: Event): void {
    const anchor = anchorOf(moved)
    if (anchor) this.show(anchor)
    else this.leave()
  }

  public onOut(moved: Event): void {
    if (anchorOf(moved)) this.leave()
  }

  public onFocus(moved: Event): void {
    const anchor = anchorOf(moved)
    if (anchor) this.show(anchor)
  }

  private leave(): void {
    const isShowing = this.text.value !== ''
    this.hide()
    if (isShowing) this.warmUntil = Date.now() + WARM_MS
  }

  private show(anchor: Element): void {
    const text = anchor.getAttribute('data-tip')
    if (!text) return
    window.clearTimeout(this.timer)
    if (this.text.value !== '' || Date.now() < this.warmUntil) void this.place(anchor, text)
    else this.timer = window.setTimeout(() => void this.place(anchor, text), DELAY_MS)
  }

  private async place(anchor: Element, text: string): Promise<void> {
    const box = anchor.getBoundingClientRect()
    const stage = { width: window.innerWidth, height: window.innerHeight }
    this.text.value = text
    this.style.value = tooltipStyle(box, null, stage)
    await nextTick()
    const bubble = this.bubble?.getBoundingClientRect()
    if (bubble) this.style.value = tooltipStyle(box, bubble, stage)
  }
}
