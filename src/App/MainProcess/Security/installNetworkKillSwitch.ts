import { app, session, type Session } from 'electron'
import { devUrl } from '../Window/devUrl'

const LOCAL_SCHEMES = ['file://', 'devtools://', 'blob:', 'data:']
const DEV_SOCKETS = ['ws://localhost', 'ws://127.0.0.1']
// The dictionary downloader's base URL, somewhere the network cannot reach.
const NO_DICTIONARY_SOURCE = 'file:///dev/null/'

// Only local schemes load, and the Vite dev server in a dev run.
function allowedOrigins(): string[] {
  const served = devUrl()
  return [...LOCAL_SCHEMES, ...(served ? [served, ...DEV_SOCKETS] : [])]
}

// The browser process downloads hunspell dictionaries past webRequest, even with
// the checker off: no language leaves none to fetch, the URL catches a stray one.
function silenceSpellchecker(target: Session): void {
  target.setSpellCheckerEnabled(false)
  target.setSpellCheckerLanguages([])
  target.setSpellCheckerDictionaryDownloadURL(NO_DICTIONARY_SOURCE)
}

// The offline guarantee (docs/standards.md, rule 1); never weaken it. Every
// request is blocked at the session, and every permission denied: nothing
// here needs one.
export function installNetworkKillSwitch(): void {
  app.on('session-created', silenceSpellchecker)
  silenceSpellchecker(session.defaultSession)
  session.defaultSession.setPermissionRequestHandler((...[, , answer]) => {
    answer(false)
  })
  const allowed = allowedOrigins()
  session.defaultSession.webRequest.onBeforeRequest((details, answer) => {
    answer({ cancel: !allowed.some((origin) => details.url.startsWith(origin)) })
  })
}
