import { loadMermaid } from './loadMermaid'

type Mermaid = Awaited<ReturnType<typeof loadMermaid>>

let queue: Promise<unknown> = Promise.resolve()

// Mermaid's configuration is global: each task sets its own and runs alone, so
// a drawing's theme cannot be reset under it across an await.
export async function withMermaid<TAnswer>(
  task: (mermaid: Mermaid) => Promise<TAnswer>
): Promise<TAnswer> {
  const turn = queue.then(async () => task(await loadMermaid()))
  queue = turn.catch(() => undefined)
  return turn
}
