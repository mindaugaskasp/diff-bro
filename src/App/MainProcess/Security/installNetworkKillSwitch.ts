import { session } from 'electron'
import { DEV_URL } from '../Window/devUrl'

const LOCAL_SCHEMES = ['file://', 'devtools://', 'blob:', 'data:']
const DEV_SOCKETS = ['ws://localhost', 'ws://127.0.0.1']

// Only local schemes load, and the Vite dev server in a dev run.
const ALLOWED = [...LOCAL_SCHEMES, ...(DEV_URL ? [DEV_URL, ...DEV_SOCKETS] : [])]
const isAllowed = (url: string): boolean => ALLOWED.some((origin) => url.startsWith(origin))

// The offline guarantee (docs/standards.md, rule 1); never weaken it. Every
// request is blocked at the session, and every permission denied: nothing
// here needs one.
export function installNetworkKillSwitch(): void {
  session.defaultSession.setPermissionRequestHandler((...[, , answer]) => {
    answer(false)
  })
  session.defaultSession.webRequest.onBeforeRequest((details, answer) => {
    answer({ cancel: !isAllowed(details.url) })
  })
}
