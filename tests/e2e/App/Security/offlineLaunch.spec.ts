import { readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { expect, freshProfileDir, launchApp, test } from '../../Support/fixtures.ts'

// The kill switch filters renderer traffic only; the browser process fetches on
// its own (the spellchecker's dictionary), and only Chromium's net log sees that.

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
// Long enough for the dictionary download a fresh profile used to start.
const SETTLE_MS = 8000

function remoteUrlsIn(netLogPath: string): string[] {
  const text = readFileSync(netLogPath, 'utf8')
  const urls = text.match(/(?:https?|wss?):\/\/[^"\s\\]+/g) ?? []
  return [...new Set(urls)].filter((url) => !LOCAL_HOSTS.has(new URL(url).hostname))
}

// Electron makes the folder at startup whatever the checker's state; a file in it is a download.
function dictionariesIn(dir: string): string[] {
  try {
    return readdirSync(join(dir, 'Dictionaries'))
  } catch {
    return []
  }
}

test('a fresh launch makes no network request and downloads no dictionary', async () => {
  const dir = freshProfileDir()
  const netLog = join(dir, 'tmp', 'net-log.json')
  const app = await launchApp(dir, { args: [`--log-net-log=${netLog}`] })
  try {
    const page = await app.firstWindow()
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(SETTLE_MS)
    const spellchecker = await app.evaluate(({ session }) => ({
      isOn: session.defaultSession.isSpellCheckerEnabled(),
      languages: session.defaultSession.getSpellCheckerLanguages()
    }))
    await app.close()
    expect(remoteUrlsIn(netLog)).toEqual([])
    expect(dictionariesIn(dir)).toEqual([])
    expect(spellchecker.isOn).toBe(false)
    // macOS checks with the OS spellchecker, whose languages Electron cannot clear.
    if (process.platform !== 'darwin') expect(spellchecker.languages).toEqual([])
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})
