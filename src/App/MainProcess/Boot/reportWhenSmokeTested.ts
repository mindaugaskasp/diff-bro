import { app } from 'electron'
import { logFolder } from '../ErrorLog/logFolder'

const SETTLE_MS = 3000

// scripts/packaged-smoke.mjs only: once the renderer is up and startup has
// settled, report what main answers and where it logs, and quit.
export function reportWhenSmokeTested(
  onceReady: (listener: () => void) => void,
  handlerNames: () => string[] | null
): void {
  if (process.env['DIFFBRO_SMOKE'] !== '1') return
  onceReady(() => {
    setTimeout(() => {
      const report = { smoke: 'ready', handlers: handlerNames(), logDir: logFolder() }
      process.stdout.write(`${JSON.stringify(report)}\n`)
      app.quit()
    }, SETTLE_MS)
  })
}
