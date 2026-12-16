import { app, session, type Session } from 'electron'
import { devUrl } from '../Window/devUrl'
import { BUNDLE_SCHEME } from './bundleScheme'

// file:// is not among them: a page reaches the disk through main alone.
const LOCAL_SCHEMES = [`${BUNDLE_SCHEME.origin}/`, 'devtools://', 'blob:', 'data:']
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

// Nothing here needs a permission or a device, asked for or merely checked.
function denyPermissions(target: Session): void {
  target.setPermissionRequestHandler((...[, , answer]) => {
    answer(false)
  })
  target.setPermissionCheckHandler(() => false)
  target.setDevicePermissionHandler(() => false)
  target.on('select-hid-device', (event, _details, choose) => {
    event.preventDefault()
    choose()
  })
  target.on('select-serial-port', (...[event, , , choose]) => {
    event.preventDefault()
    choose('')
  })
  target.on('select-usb-device', (event, _details, choose) => {
    event.preventDefault()
    choose()
  })
}

function fence(target: Session, allowed: readonly string[]): void {
  silenceSpellchecker(target)
  denyPermissions(target)
  target.webRequest.onBeforeRequest((details, answer) => {
    answer({ cancel: !allowed.some((origin) => details.url.startsWith(origin)) })
  })
}

// The offline guarantee (docs/standards.md, rule 1); never weaken it. Every
// session, the default one and any made later, blocks every request but a
// local one and denies every permission.
export function installNetworkKillSwitch(): void {
  const allowed = allowedOrigins()
  app.on('session-created', (made) => {
    fence(made, allowed)
  })
  fence(session.defaultSession, allowed)
}
