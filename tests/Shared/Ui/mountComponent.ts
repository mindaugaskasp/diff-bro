import { type Pinia, createPinia, setActivePinia } from 'pinia'
import { afterEach } from 'vitest'
import {
  type App,
  type Component,
  type VNode,
  type VNodeChild,
  camelize,
  createApp,
  h,
  nextTick,
  shallowReactive,
  toHandlerKey
} from 'vue'
import { DEFAULT_LOCALE } from '../../../src/Shared/I18n/defaultLocale'
import { i18n } from '../../../src/Shared/Ui/Locale/i18n'

export type PropsOf<TComponent> = TComponent extends abstract new (...args: never[]) => {
  readonly $props: infer TProps
}
  ? TProps
  : Readonly<Record<string, unknown>>

type WindowApi = Window['api']

type SlotRender = (scope: Readonly<Record<string, unknown>>) => VNodeChild

type ElementKind<TElement extends Element> = abstract new () => TElement

interface Finder {
  (selector: string): HTMLElement
  <TElement extends Element>(selector: string, kind: ElementKind<TElement>): TElement
}

export interface MountOptions {
  readonly slots?: Readonly<Record<string, SlotRender>>
  readonly provide?: Readonly<Record<string | symbol, unknown>>
  readonly api?: Partial<WindowApi>
  readonly pinia?: Pinia
  // Ids of elements a <Teleport to="#id"> needs; `body` is always there.
  readonly targets?: readonly string[]
}

export interface Mounted<TProps> {
  readonly root: HTMLElement
  readonly pinia: Pinia
  readonly emissions: (name: string) => readonly (readonly unknown[])[]
  readonly find: Finder
  readonly findAll: (selector: string) => HTMLElement[]
  readonly setProps: (changes: Partial<TProps>) => Promise<void>
  readonly settle: () => Promise<void>
  readonly unmount: () => void
}

const MICROTASK_TURNS = 50
const cleanups: (() => void)[] = []

afterEach(() => {
  for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
})

const isListener = (candidate: unknown): candidate is (...given: unknown[]) => unknown =>
  typeof candidate === 'function'

function emitNamesOf(component: object): string[] {
  const declared: unknown = Reflect.get(component, 'emits')
  if (Array.isArray(declared)) return declared.filter((name) => typeof name === 'string')
  return typeof declared === 'object' && declared !== null ? Object.keys(declared) : []
}

function installApi(api: Partial<WindowApi>): () => void {
  const previous = Object.getOwnPropertyDescriptor(window, 'api')
  Object.defineProperty(window, 'api', { configurable: true, writable: true, value: api })
  return () => {
    if (previous) Object.defineProperty(window, 'api', previous)
    else Reflect.deleteProperty(window, 'api')
  }
}

function placeTargets(ids: readonly string[]): () => void {
  const placed = ids.map((id) => {
    const target = document.createElement('div')
    target.id = id
    document.body.append(target)
    return target
  })
  return () => {
    for (const target of placed) target.remove()
  }
}

function provideAll(app: App, provided: Readonly<Record<string | symbol, unknown>>): void {
  for (const key of Reflect.ownKeys(provided)) app.provide(key, Reflect.get(provided, key))
}

async function settle(): Promise<void> {
  for (let turn = 0; turn < MICROTASK_TURNS; turn += 1) await Promise.resolve()
  await nextTick()
}

function found(selector: string): HTMLElement
function found<TElement extends Element>(selector: string, kind: ElementKind<TElement>): TElement
function found(selector: string, kind: ElementKind<Element> = HTMLElement): Element {
  const element = document.body.querySelector(selector)
  if (!(element instanceof kind)) throw new Error(`nothing in the document matches ${selector}`)
  return element
}

function allFound(selector: string): HTMLElement[] {
  return [...document.body.querySelectorAll(selector)].filter(
    (element) => element instanceof HTMLElement
  )
}

function recordingListeners(
  component: object,
  live: Readonly<Record<string, unknown>>,
  events: Map<string, unknown[][]>
): Record<string, (...given: unknown[]) => void> {
  return Object.fromEntries(
    emitNamesOf(component).map((name) => {
      const key = toHandlerKey(camelize(name))
      const listener = (...given: unknown[]): void => {
        events.set(name, [...(events.get(name) ?? []), given])
        const own = live[key]
        if (isListener(own)) own(...given)
      }
      return [key, listener]
    })
  )
}

// Mounts a component in a fresh app with Pinia and the English catalogue, the way
// main.ts composes the window, and takes it down after the test.
export function mountComponent<TComponent extends Component>(
  component: TComponent,
  props: PropsOf<TComponent> & object,
  options: MountOptions = {}
): Mounted<PropsOf<TComponent>> {
  const live = shallowReactive(Object.assign<Record<string, unknown>, object>({}, props))
  const events = new Map<string, unknown[][]>()
  const listeners = recordingListeners(component, live, events)
  const pinia = options.pinia ?? createPinia()
  setActivePinia(pinia)
  i18n.global.locale.value = DEFAULT_LOCALE
  const app = createApp({
    render: (): VNode => h(component, Object.assign({}, live, listeners), options.slots)
  })
  app.use(pinia).use(i18n)
  provideAll(app, options.provide ?? {})
  const restoreApi = options.api ? installApi(options.api) : (): void => undefined
  const removeTargets = placeTargets(options.targets ?? [])
  const root = document.createElement('div')
  document.body.append(root)
  app.mount(root)
  let isMounted = true
  const unmount = (): void => {
    if (isMounted) app.unmount()
    isMounted = false
  }
  cleanups.push(() => {
    unmount()
    root.remove()
    removeTargets()
    restoreApi()
  })
  return {
    root,
    pinia,
    emissions: (name) => events.get(name) ?? [],
    find: found,
    findAll: allFound,
    setProps: async (changes): Promise<void> => {
      Object.assign(live, changes)
      await nextTick()
    },
    settle,
    unmount
  }
}
