import { join } from 'node:path'
import { Worker } from 'node:worker_threads'
import { startWorkbookThreads } from '../../../Modules/Spreadsheet/index'
import { appendLog } from '../ErrorLog/appendLog'

const READ_TIMEOUT_MS = 30_000
// electron.vite.config.ts builds the entry under this name, beside index.js.
const WORKER_FILE = 'xlsxWorker.js'

// Inflating and scanning a workbook took main's thread for up to most of a second.
export const workbookSheets = startWorkbookThreads({
  spawn: () => new Worker(join(__dirname, WORKER_FILE)),
  timeoutMs: READ_TIMEOUT_MS,
  noteUnavailable: (fault): void => {
    appendLog({
      source: 'main',
      message: `Workbook thread unavailable, reading on main: ${String(fault)}`
    })
  }
})
