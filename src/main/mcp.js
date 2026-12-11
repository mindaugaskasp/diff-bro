// Opens no socket, never takes the single-instance lock, never writes the library.
import { app } from 'electron'
import { createInterface } from 'readline'
import { createReadStream } from 'fs'
import { join } from 'path'
import { execFile } from 'child_process'
import { claudeServerOf } from '../App/Main/claudeServerOf'
import { forwardLaunches } from '../Modules/Claude/index'
import { diffAad, snippetAad } from '../shared-legacy/entryAad'
import { EXPLICIT_LANGUAGES } from '../shared-legacy/snippetLanguages'
import { MAX_TAG_DEPTH, isTagTooDeep } from '../shared-legacy/tagPath'
import { diffLines, toUnifiedDiff } from '../shared-legacy/unifiedDiff'
import { installNetworkKillSwitch } from './security'
import { readSnippetStore, readVaultStore } from './appData'
import { readExistingVaultKey } from './vault'
import { vaultDecrypt } from './vaultCrypt'
import * as inbox from './inboxStore'
import { batchOpenFiles } from './openFileBatch'

const sessionFor = (keyOf) =>
  claudeServerOf({
    profile: () => app.getPath('userData'),
    key: keyOf,
    inbox,
    snippetsText: readSnippetStore,
    vaultText: readVaultStore,
    vaultDecrypt,
    snippetAad,
    diffAad,
    diffLines,
    toUnifiedDiff,
    languages: EXPLICIT_LANGUAGES,
    maxTagDepth: MAX_TAG_DEPTH,
    isTagTooDeep,
    version: app.getVersion(),
    now: Date.now
  })

async function serve() {
  // On Windows Electron's process.stdin reports EOF at once; handle 0 itself is readable.
  const input =
    process.platform === 'win32'
      ? createReadStream(null, { fd: 0, autoClose: false })
      : process.stdin
  installNetworkKillSwitch()
  // Retried per request: a client may start this before the app has made a key.
  let key = null
  const session = sessionFor(() => key)
  const lines = createInterface({ input, crlfDelay: Infinity })
  for await (const line of lines) {
    key ??= await readExistingVaultKey().catch(() => null)
    const response = await session.answerLine(line)
    if (response) process.stdout.write(`${JSON.stringify(response)}\n`)
  }
  app.quit()
}

export function startMcp() {
  // stdout is the protocol channel; a stray log line would corrupt it.
  console.log = console.info = console.warn = console.error
  app.dock?.hide()
  if (process.platform === 'darwin') {
    forwardLaunches({
      app,
      execPath: process.execPath,
      launch: (file, args) => execFile(file, args, () => {}),
      batch: batchOpenFiles
    })
  }
  app.setPath('sessionData', join(app.getPath('userData'), 'mcp-session'))
  app.whenReady().then(serve)
}
