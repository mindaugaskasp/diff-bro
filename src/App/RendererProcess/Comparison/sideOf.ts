import type { LoadedSide } from '../../../Modules/Comparison/renderer'

type Answer = Readonly<Record<string, unknown>> | null | undefined

// What legacy main answered a read with, as a side: a file, or what it
// said in place of one.
export function sideOf(answer: Answer): LoadedSide | null {
  if (!answer) return null
  const { name, path, error, message } = answer
  return {
    ...answer,
    name: typeof name === 'string' ? name : '',
    path: typeof path === 'string' ? path : null,
    error: typeof error === 'string' ? error : undefined,
    message: typeof message === 'string' ? message : undefined
  }
}
