import { app } from 'electron'
import { execFile } from 'node:child_process'
import { createReadStream } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { forwardLaunches } from '../../../Modules/Claude/index'
import { batchOpenFiles } from '../../../Modules/Comparison/index'
import { EXPLICIT_LANGUAGES, MAX_TAG_DEPTH, isTagTooDeep } from '../../../Modules/Snippets/index'
import { claudeServerOf } from './claudeServerOf'
import { installNetworkKillSwitch } from '../Security/installNetworkKillSwitch'
import { VAULT } from '../Vault/vault'

type Key = Awaited<ReturnType<typeof VAULT.existingKey>>

const sessionFor = (keyOf: () => Key | null): ReturnType<typeof claudeServerOf> =>
  claudeServerOf({
    profile: () => app.getPath('userData'),
    key: keyOf,
    snippetsText: () => VAULT.storeText('snippets'),
    vaultText: () => VAULT.storeText('vault'),
    languages: EXPLICIT_LANGUAGES,
    maxTagDepth: MAX_TAG_DEPTH,
    isTagTooDeep,
    version: app.getVersion(),
    now: Date.now
  })

// On Windows Electron's process.stdin reports EOF at once; descriptor 0 itself is readable.
const inputOf = (): NodeJS.ReadableStream =>
  process.platform === 'win32' ? createReadStream('', { fd: 0, autoClose: false }) : process.stdin

async function serve(): Promise<void> {
  const input = inputOf()
  installNetworkKillSwitch()
  // Retried per request: a client may start this before the app has made a key.
  const held: { key: Key | null } = { key: null }
  const session = sessionFor(() => held.key)
  const lines = createInterface({ input, crlfDelay: Infinity })
  for await (const line of lines) {
    held.key ??= await VAULT.existingKey().catch(() => null)
    const response = await session.answerLine(line)
    if (response) process.stdout.write(`${JSON.stringify(response)}\n`)
  }
  app.quit()
}

// macOS hands a Dock or Finder launch to this window-less process too.
function forwardMacLaunches(): void {
  if (process.platform !== 'darwin') return
  forwardLaunches({
    app,
    execPath: process.execPath,
    launch: (file, args): void => {
      execFile(file, args, () => undefined)
    },
    batch: batchOpenFiles
  })
}

// `diffbro mcp`: opens no socket, never takes the single-instance lock, never
// writes the library.
export function startMcp(): void {
  // stdout is the protocol channel; a stray log line would corrupt it.
  Object.assign(console, { log: console.error, ['info']: console.error, warn: console.error })
  app.dock?.hide()
  forwardMacLaunches()
  app.setPath('sessionData', join(app.getPath('userData'), 'mcp-session'))
  void app.whenReady().then(serve)
}
