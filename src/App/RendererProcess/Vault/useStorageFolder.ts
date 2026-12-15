import { type Ref, ref } from 'vue'

// The folder the app keeps its files in. One request serves every component: the path
// cannot change while the app runs.
const folder = ref('')
const asked = { isAsked: false }

const dirOf = (answer: unknown): unknown =>
  typeof answer === 'object' && answer !== null ? Reflect.get(answer, 'dir') : null

export function useStorageFolder(): Ref<string> {
  if (!asked.isAsked) {
    asked.isAsked = true
    const ask: unknown = Reflect.get(window.api, 'dataDirGet')
    if (typeof ask === 'function') {
      void Promise.resolve(Reflect.apply(ask, window.api, [])).then((answer: unknown) => {
        const dir = dirOf(answer)
        if (typeof dir === 'string' && dir !== '') folder.value = dir
      })
    }
  }
  return folder
}
