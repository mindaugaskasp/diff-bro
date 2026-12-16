import { describe, expect, it, vi } from 'vitest'
import { type AppConfig, type VNode, getCurrentInstance, h } from 'vue'
import { useErrorStore } from '../../../src/App/RendererProcess/ErrorLog/useErrorStore'

interface BootWorld {
  readonly order: string[]
  readonly logged: unknown[]
  errorHandler: AppConfig['errorHandler'] | undefined
  translated: string
  errors: ReturnType<typeof useErrorStore> | null
}

const world = vi.hoisted((): BootWorld => ({
  order: [],
  logged: [],
  errorHandler: undefined,
  translated: '',
  errors: null
}))

vi.mock('../../../src/App/RendererProcess/Editor/monacoSetup', () => {
  world.order.push('monaco')
  return {}
})

vi.mock('../../../src/App/RendererProcess/BundleUpdate/installUpdateRecovery', () => ({
  installUpdateRecovery: (): void => {
    world.order.push('update recovery')
  }
}))

vi.mock('../../../src/App/RendererProcess/App.vue', () => ({
  default: {
    setup: (): (() => VNode) => {
      world.order.push('window')
      const app = getCurrentInstance()?.appContext
      world.errorHandler = app?.config.errorHandler
      world.translated = String(app?.config.globalProperties.$t('app.dropUpToTwo'))
      world.errors = useErrorStore()
      window.dispatchEvent(new ErrorEvent('error', { error: new Error('while mounting') }))
      return (): VNode => h('div', { class: 'app' })
    }
  }
}))

Reflect.set(window, 'api', {
  appVersion: '1.2.3',
  logError: (record: unknown): void => {
    world.logged.push(record)
  }
})
document.body.innerHTML = '<div id="app"></div>'
const idle: (() => void)[] = []
Reflect.set(window, 'requestIdleCallback', (run: () => void): void => {
  idle.push(run)
})

await import('../../../src/App/RendererProcess/main')

describe('the main window', () => {
  it('is named after the installed version', () => {
    expect(document.title).toBe('Diff Bro v1.2.3')
  })

  it('mounts the window into the page', () => {
    expect(document.querySelector('#app .app')).not.toBeNull()
  })

  it('paints the window and arms the update recovery before Monaco loads, once idle', async () => {
    expect(world.order).toEqual(['window', 'update recovery'])
    for (const run of idle) run()
    await vi.waitFor(() => {
      expect(world.order).toEqual(['window', 'update recovery', 'monaco'])
    })
  })

  it('speaks the catalogue’s words', () => {
    expect(world.translated).toBe('Drop up to two files to compare')
  })

  it('catches a window error raised while it mounts', () => {
    expect(world.errors?.lastError?.message).toBe('while mounting')
    expect(world.logged).toHaveLength(1)
  })

  it('hands an error Vue caught to the same error store', () => {
    world.errorHandler?.(new Error('in a render'), null, 'render function')
    expect(world.errors?.lastError?.message).toBe('in a render')
  })
})
