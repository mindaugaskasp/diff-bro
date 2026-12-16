import { describe, expect, it, vi } from 'vitest'
import { type VNode, h } from 'vue'

interface LauncherWorld {
  readonly summons: (() => void)[]
  readonly mounted: string[]
}

const world = vi.hoisted((): LauncherWorld => ({ summons: [], mounted: [] }))

vi.mock('../../../src/App/RendererProcess/QuickLook/QuickLook.vue', () => ({
  default: {
    setup: (): (() => VNode) => {
      world.mounted.push('launcher')
      return (): VNode => h('div', { class: 'ql' })
    }
  }
}))

const kept: Record<string, string> = { theme: 'nord' }
Reflect.set(window, 'api', {
  storeLoad: (name: string): string | null => kept[name] ?? null,
  onQuickLookShow: (listener: () => void): void => {
    world.summons.push(listener)
  }
})
document.body.innerHTML = '<div id="app"></div>'

await import('../../../src/App/RendererProcess/quicklook')

describe('the quick look-up window', () => {
  it('mounts the launcher into the page', () => {
    expect(world.mounted).toEqual(['launcher'])
    expect(document.querySelector('#app .ql')).not.toBeNull()
  })

  it('wears the main window’s theme from the start', () => {
    expect(document.documentElement.dataset['theme']).toBe('nord')
  })

  it('names the route it was opened on, for the stylesheet', () => {
    expect(document.documentElement.dataset['launcherRoute']).toBe('overlay')
    expect(document.documentElement.style.getPropertyValue('--ql-gutter')).toBe('20px')
  })

  it('takes the theme up again on each summons', () => {
    kept['theme'] = 'sepia'
    for (const summon of world.summons) summon()
    expect(document.documentElement.dataset['theme']).toBe('sepia')
  })
})
