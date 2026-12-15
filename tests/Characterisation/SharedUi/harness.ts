import { type Component, type VNode, createApp, h } from 'vue'

const bare = (tag: string, setup: () => void, child?: Component): Component => ({
  setup(): () => VNode {
    setup()
    return () => (child ? h(tag, [h(child)]) : h(tag))
  }
})

function mount(root: Component): () => void {
  const app = createApp(root)
  const host = document.createElement('div')
  document.body.append(host)
  app.mount(host)
  return (): void => {
    app.unmount()
    host.remove()
  }
}

// Runs `setup` inside a mounted render-less component, so its lifecycle hooks
// fire; the answer unmounts it.
export const mountWith = (setup: () => void): (() => void) => mount(bare('div', setup))

// What `setup` gave back inside a mounted component, and how to unmount it.
export function mountFor<TAnswer>(setup: () => TAnswer): { answer: TAnswer; unmount: () => void } {
  const held: { answer?: TAnswer } = {}
  const unmount = mountWith(() => {
    held.answer = setup()
  })
  if (held.answer === undefined) throw new Error('the component did not mount')
  return { answer: held.answer, unmount }
}

// A field of what the window kept under `name`, or undefined.
export function storedField(name: string, field: string): unknown {
  const kept: unknown = JSON.parse(localStorage.getItem(`diffbro.${name}`) ?? 'null')
  return typeof kept === 'object' && kept !== null ? Reflect.get(kept, field) : undefined
}

// A parent that runs `outer` around a child that runs `inner`, for what one
// provides and the other injects.
export const mountNested = (outer: () => void, inner: () => void): (() => void) =>
  mount(bare('div', outer, bare('span', inner)))
