import { bundlePathOf } from '../Domain/Setup/bundlePathOf'

const OPEN = '/usr/bin/open'
const BATCH_MS = 150

// Electron's app, by what the hand-over listens to.
interface Listening {
  on(event: 'activate', listener: () => void): unknown
  on(
    event: 'open-file',
    listener: (event: { preventDefault(): void }, path: string) => void
  ): unknown
  readonly dock?: { hide(): void } | undefined
}

export interface HandOver {
  readonly app: Listening
  readonly execPath: string
  readonly launch: (file: string, args: string[]) => void
  // Collects paths that arrive close together into one delivery.
  readonly batch: (deliver: (paths: string[]) => void, windowMs: number) => (path: string) => void
}

// macOS hands a Dock or Finder launch to any process of the bundle, this
// window-less server included. Only the paths macOS sent are passed on.
export function forwardLaunches({ app, execPath, launch, batch }: HandOver): void {
  const bundle = bundlePathOf(execPath)
  if (bundle === null) return
  const handOver = (files: string[]): void => {
    launch(OPEN, ['-n', '-a', bundle, ...(files.length > 0 ? ['--args', ...files] : [])])
    app.dock?.hide()
  }
  const queueFile = batch(handOver, BATCH_MS)
  app.on('activate', () => {
    handOver([])
  })
  app.on('open-file', (event, path) => {
    event.preventDefault()
    queueFile(path)
  })
}
