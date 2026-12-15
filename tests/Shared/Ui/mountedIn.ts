import { createApp } from 'vue'

// Runs a composable inside a mounted component, so its lifecycle hooks
// register; answers what it returned and how to unmount it.
export function mountedIn<TAnswer>(compose: () => TAnswer): {
  answer: TAnswer
  unmount: () => void
} {
  const held: { answer?: TAnswer } = {}
  const app = createApp({
    setup: () => {
      held.answer = compose()
      return (): null => null
    }
  })
  app.mount(document.createElement('div'))
  if (held.answer === undefined) throw new Error('the composable answered nothing')
  return {
    answer: held.answer,
    unmount: (): void => {
      app.unmount()
    }
  }
}
