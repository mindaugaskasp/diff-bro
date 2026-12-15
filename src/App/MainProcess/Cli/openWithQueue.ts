import { app } from 'electron'
import { batchOpenFiles } from '../../../Modules/Comparison/index'
import { CLI_ROUTE } from './cliRoute'

const OPEN_FILE_BATCH_MS = 150

const early: string[] = []
const held: { deliver: (path: string) => void } = {
  deliver: (path): void => {
    early.push(path)
  }
}

// `open-file` fires before whenReady on the launch it caused, so it is
// listened for at import and what arrives early is held until the windows are up.
export const OPEN_WITH_QUEUE = {
  listen: (): void => {
    app.on('open-file', (event, path) => {
      event.preventDefault()
      held.deliver(path)
    })
  },
  // deliver() still queues until the renderer is up.
  drain: (): void => {
    held.deliver = batchOpenFiles(CLI_ROUTE.routeOpenWith, OPEN_FILE_BATCH_MS)
    if (early.length > 0) CLI_ROUTE.routeOpenWith(early.splice(0))
  }
}
