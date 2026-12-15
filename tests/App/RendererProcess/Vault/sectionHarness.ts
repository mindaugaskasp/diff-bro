import { type Pinia, createPinia, setActivePinia } from 'pinia'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import type { SavedDiff } from '../../../../src/Modules/Vault/Domain/SavedDiff'
import type { MountOptions } from '../../../Shared/Ui/mountComponent'

// What a diff section asks main for: the folder its rows name, and an import.
export interface SectionBridge {
  readonly imports: number[]
  readonly api: NonNullable<MountOptions['api']>
}

export function sectionBridge(): SectionBridge {
  const imports: number[] = []
  return {
    imports,
    api: {
      dataDirGet: (): Promise<{ dir: string }> => Promise.resolve({ dir: '' }),
      importDiff: (): Promise<{ ok: false; error: string }> => {
        imports.push(imports.length)
        return Promise.resolve({ ok: false, error: 'canceled' })
      }
    }
  }
}

// A fresh Pinia whose vault already holds the diffs, so the section mounts onto them.
export function piniaHolding(entries: SavedDiff[]): Pinia {
  const pinia = createPinia()
  setActivePinia(pinia)
  useVaultStore().entries = entries
  return pinia
}

// jsdom draws no layout, so it has no scrollIntoView for a revealed row.
export function scrollingRows(): string[] {
  const scrolled: string[] = []
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value(this: Element): void {
      scrolled.push(this.getAttribute('data-new-row') ?? '')
    }
  })
  return scrolled
}

export function stopScrollingRows(): void {
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
}

// A drag event carrying the payload a row sets, dropped at the top of its target.
export function dragEventOf(type: string): Event {
  const dragged = new MouseEvent(type, { bubbles: true, cancelable: true, clientY: 0 })
  Object.defineProperty(dragged, 'dataTransfer', {
    value: { setData: (): void => undefined, dropEffect: 'none' }
  })
  return dragged
}
