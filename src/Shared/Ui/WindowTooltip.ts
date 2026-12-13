import { type Ref, nextTick, ref } from 'vue'
import { tooltipStyle } from './tooltipStyle'

const DELAY_MS = 300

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

  public holdBubble(bubble: unknown): void {
    this.bubble = bubble instanceof Element ? bubble : null
  }

  public hide(): void {
    window.clearTimeout(this.timer)
    this.text.value = ''
  }

  public onOver(moved: Event): void {
    const anchor = anchorOf(moved)
    if (anchor) this.show(anchor)
    else this.hide()
  }

  public onOut(moved: Event): void {
    if (anchorOf(moved)) this.hide()
  }

  public onFocus(moved: Event): void {
    const anchor = anchorOf(moved)
    if (anchor) this.show(anchor)
  }

  private show(anchor: Element): void {
    const text = anchor.getAttribute('data-tip')
    if (!text) return
    window.clearTimeout(this.timer)
    this.timer = window.setTimeout(() => void this.place(anchor, text), DELAY_MS)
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
