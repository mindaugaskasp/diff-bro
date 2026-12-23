import { WORKBOOK_READY } from './workbookReady'
import { workbookReply } from './workbookReply'

interface ThreadPort {
  on(event: 'message', hear: (request: unknown) => void): unknown
  postMessage(reply: unknown): void
}

export function serveWorkbooks(port: ThreadPort, parse: Parameters<typeof workbookReply>[1]): void {
  port.on('message', (request) => {
    port.postMessage(workbookReply(request, parse))
  })
  port.postMessage(WORKBOOK_READY)
}
