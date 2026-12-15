import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  MAIL_ENTRY,
  SEALED_PATH,
  desk,
  handoff,
  isSafeMailtoUrl,
  keyHandoff,
  records,
  resetDesk,
  senderWindow
} from './subject'

const SEALED_NAME = '3f9c1ab27de40852.diffbro'
const STAGED_PATH = '/stage/c-1/Ana laptop.diffbrokey'

function openedUrl(): URL {
  const [url] = records.openedUrls()
  if (url === undefined) throw new Error('nothing was opened')
  return new URL(url)
}

beforeEach(() => {
  resetDesk()
})

describe('emailing a sealed diff', () => {
  it('seals nothing for a recipient the trust store does not know', async () => {
    desk.resolved = { error: 'unknown-recipient' }
    expect(await handoff()).toEqual({ kind: 'refused', code: 'unknown-recipient' })
    expect(records.sealedFor()).toEqual([])
    expect(records.confirms()).toEqual([])
    expect(records.openedUrls()).toEqual([])
  })

  it('seals nothing for a recipient with no address, and says who', async () => {
    desk.resolved = { error: 'no-address', who: ['Ana'] }
    expect(await handoff()).toEqual({ kind: 'refused', code: 'no-address', who: ['Ana'] })
    expect(records.sealedFor()).toEqual([])
  })

  it('answers a missing identity key as a refusal, with nothing opened', async () => {
    desk.hasIdentity = false
    expect(await handoff()).toEqual({ kind: 'refused', code: 'identity-unavailable' })
    expect(records.sealedFor()).toEqual([])
    expect(records.openedUrls()).toEqual([])
  })

  it('passes a sealing refusal straight back, and a cancelled save as a cancel with no file', async () => {
    desk.sealed = { error: 'expired' }
    expect(await handoff()).toEqual({ kind: 'refused', code: 'expired' })
    desk.sealed = { canceled: true }
    expect(await handoff()).toEqual({ kind: 'cancelled' })
    expect(records.confirms()).toEqual([])
    expect(records.openedUrls()).toEqual([])
    expect(records.copies()).toEqual([])
  })

  // Past the write the file exists, so every refusal carries its path.
  it('refuses a recipient list too long for a URL, and names the written file', async () => {
    desk.resolved = {
      ok: true,
      to: Array.from({ length: 40 }, (_unused, index) => ({
        label: `R${String(index)}`,
        email: `${'r'.repeat(50)}${String(index)}@${'d'.repeat(60)}.com`
      }))
    }
    expect(await handoff()).toEqual({ kind: 'refused', code: 'note-too-long', path: SEALED_PATH })
    expect(records.confirms()).toEqual([])
    expect(records.openedUrls()).toEqual([])
  })

  it('refuses an address the URL cannot carry, and names the written file', async () => {
    desk.resolved = { ok: true, to: [{ label: 'Ana', email: 'a@b.co\r\nBcc: evil@x.com' }] }
    expect(await handoff()).toEqual({ kind: 'refused', code: 'bad-address', path: SEALED_PATH })
    expect(records.openedUrls()).toEqual([])
  })

  // Hard rule 7: the OS is handed nothing until the user has said yes.
  it("confirms in a box on the sender's window before anything is opened", async () => {
    desk.willConfirm = false
    expect(await handoff()).toEqual({ kind: 'cancelled', path: SEALED_PATH })
    expect(records.confirms()).toEqual([
      {
        type: 'question',
        buttons: ['Open my mail app', 'Cancel'],
        defaultId: 0,
        cancelId: 1,
        message: 'Open a new message in your mail app?',
        detail:
          `To: ana@example.com\n\n${SEALED_NAME} is already saved. Diff Bro will copy it to the ` +
          'clipboard so you can paste it into the message — it does not send anything itself.',
        parent: senderWindow
      }
    ])
    expect(records.openedUrls()).toEqual([])
    expect(records.copies()).toEqual([])
    expect(records.revealedPaths()).toEqual([])
  })

  it('reports a machine with no mail app, reveals the file and keeps its path', async () => {
    desk.hasMailApp = false
    expect(await handoff()).toEqual({
      kind: 'refused',
      code: 'no-mail-app',
      path: SEALED_PATH,
      name: SEALED_NAME,
      isCopied: true
    })
    expect(records.revealedPaths()).toEqual([SEALED_PATH])
    desk.canCopy = false
    expect(await handoff({ reveal: false })).toMatchObject({ code: 'no-mail-app', isCopied: false })
    expect(records.revealedPaths()).toEqual([SEALED_PATH])
  })

  it('asks the trust store and the sealer for exactly the recipients it was given', async () => {
    const entry = { name: 'a ↔ b', expiresAt: 0 }
    await handoff({ entry, recipientFps: ['fp-ana', 'fp-ruta'] })
    expect(records.addressedFor()).toEqual([['fp-ana', 'fp-ruta']])
    expect(records.sealedFor()).toEqual([['fp-ana', 'fp-ruta']])
    expect(records.sealedEntries()).toEqual([entry])
  })

  it('opens an addressed draft, copies the sealed file and reveals it', async () => {
    expect(await handoff({ note: 'Have a look' })).toEqual({
      kind: 'opened',
      path: SEALED_PATH,
      name: SEALED_NAME,
      isCopied: true,
      to: 'Ana'
    })
    expect(records.openedUrls()).toHaveLength(1)
    expect(openedUrl().protocol).toBe('mailto:')
    expect(openedUrl().pathname).toBe('ana@example.com')
    expect(openedUrl().searchParams.get('body')).toBe('Have a look')
    expect(records.copies()).toEqual([SEALED_PATH])
    expect(records.revealedPaths()).toEqual([SEALED_PATH])
  })

  it("addresses several recipients, by the trust store's addresses and labels", async () => {
    desk.resolved = {
      ok: true,
      to: [
        { label: 'Ana', email: 'ana@example.com' },
        { label: 'Rūta', email: 'ruta@example.com' }
      ]
    }
    expect(await handoff()).toMatchObject({ kind: 'opened', to: 'Ana, Rūta' })
    expect(openedUrl().pathname).toBe('ana@example.com,ruta@example.com')
    expect(records.confirms()[0]?.detail).toContain('ana@example.com, ruta@example.com')
  })

  it('fills the subject from the entry, with a default when no template is given', async () => {
    await handoff()
    expect(openedUrl().searchParams.get('subject')).toBe('Sealed diff: config-v1 ↔ config-v2')
    resetDesk()
    await handoff({ subjectTemplate: '{name} until {expires}' })
    const expires = new Date(Date.UTC(2026, 7, 5)).toLocaleString()
    expect(openedUrl().searchParams.get('subject')).toBe(`config-v1 ↔ config-v2 until ${expires}`)
    resetDesk()
    await handoff({ subjectTemplate: '{name}|{expires}|', entry: { name: 'n' } })
    expect(openedUrl().searchParams.get('subject')).toBe('n||')
  })

  it('never opens a URL that carries an attachment or a control character', async () => {
    await handoff({
      note: 'see attach=/etc/passwd&attachment=/etc/hosts',
      entry: { name: 'a\r\nBcc: x@y.co' }
    })
    expect([...openedUrl().searchParams.keys()].toSorted()).toEqual(['body', 'subject'])
    expect(openedUrl().searchParams.get('subject')).toBe('Sealed diff: a Bcc: x@y.co')
    expect(isSafeMailtoUrl(records.openedUrls()[0])).toBe(true)
  })

  it('still opens the draft when the copy did not land', async () => {
    desk.canCopy = false
    expect(await handoff()).toMatchObject({ kind: 'opened', isCopied: false })
    expect(records.openedUrls()).toHaveLength(1)
  })

  it('reveals unless it is told not to', async () => {
    await handoff({ reveal: false })
    expect(records.revealedPaths()).toEqual([])
    expect(records.copies()).toEqual([SEALED_PATH])
    await handoff({ reveal: true })
    await handoff({})
    expect(records.revealedPaths()).toEqual([SEALED_PATH, SEALED_PATH])
  })
})

describe('emailing a public key', () => {
  it('answers a missing identity key as a refusal, with nothing staged', async () => {
    desk.hasIdentity = false
    expect(await keyHandoff()).toEqual({ kind: 'refused', code: 'identity-unavailable' })
    expect(records.stagedNames()).toEqual([])
  })

  it('answers a refused staging with its code, and opens nothing', async () => {
    desk.staged = { code: 'too-large' }
    expect(await keyHandoff()).toEqual({ kind: 'refused', code: 'too-large' })
    expect(records.confirms()).toEqual([])
    expect(records.openedUrls()).toEqual([])
  })

  it('confirms before anything is opened, and a cancel keeps the staged file', async () => {
    desk.willConfirm = false
    expect(await keyHandoff({ label: 'Ana laptop' })).toEqual({
      kind: 'cancelled',
      path: STAGED_PATH
    })
    expect(records.confirms()).toEqual([
      {
        type: 'question',
        buttons: ['Open my mail app', 'Cancel'],
        defaultId: 0,
        cancelId: 1,
        message: 'Open a new message with your key ready to paste?',
        detail:
          'Ana laptop.diffbrokey is already on the clipboard as a file — paste it into the ' +
          'message and address it yourself. The draft includes your fingerprint so the other ' +
          'person can verify it with you.',
        parent: senderWindow
      }
    ])
    expect(records.openedUrls()).toEqual([])
    expect(records.copies()).toEqual([])
  })

  it('falls back to the clipboard and a reveal when no mail app answers', async () => {
    desk.hasMailApp = false
    expect(await keyHandoff()).toEqual({
      kind: 'refused',
      code: 'no-mail-app',
      path: STAGED_PATH,
      name: 'Ana laptop.diffbrokey',
      isCopied: true
    })
    expect(records.revealedPaths()).toEqual([STAGED_PATH])
  })

  it('stages the key under its label, copies it and opens an unaddressed draft', async () => {
    expect(await keyHandoff({ label: 'Ana laptop' })).toEqual({
      kind: 'opened',
      path: STAGED_PATH,
      name: 'Ana laptop.diffbrokey',
      isCopied: true,
      to: ''
    })
    expect(records.stagedNames()).toEqual(['Ana laptop.diffbrokey'])
    expect(records.stagedTexts()).toEqual(['KEYFILE fp1234abcd'])
    expect(records.copies()).toEqual([STAGED_PATH])
    expect(openedUrl().pathname).toBe('')
    expect([...openedUrl().searchParams.keys()].toSorted()).toEqual(['body', 'subject'])
    expect(openedUrl().searchParams.get('subject')).toBe('My Diff Bro key — Ana laptop')
    expect(openedUrl().searchParams.get('body')).toContain('fp1234abcd')
    expect(isSafeMailtoUrl(records.openedUrls()[0], true)).toBe(true)
  })

  it('asks for the key with the label it was given, or none when it is not text', async () => {
    await keyHandoff({ label: 'Work' })
    await keyHandoff({ label: 42 })
    await keyHandoff()
    expect(records.keyLabels()).toEqual(['Work', null, null])
  })

  it('reveals unless it is told not to', async () => {
    await keyHandoff({ reveal: false })
    expect(records.revealedPaths()).toEqual([])
    await keyHandoff()
    expect(records.revealedPaths()).toEqual([STAGED_PATH])
  })
})

const SOCKETS = /from\s+['"](?:node:)?(?:net|tls|http|https|http2|dgram)['"]/
const RELATIVE = /from\s+['"](\.{1,2}\/[^'"]+)['"]/g
const SUFFIXES = ['', '.ts', '.js', '/index.ts']

function sourceAt(path: string): { file: string; text: string } | null {
  for (const suffix of SUFFIXES) {
    try {
      return { file: path + suffix, text: readFileSync(path + suffix, 'utf8') }
    } catch {
      // Not this spelling of the path.
    }
  }
  return null
}

function graphFrom(entry: string): Map<string, string> {
  const seen = new Map<string, string>()
  const queue = [entry]
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    const source = sourceAt(next)
    if (!source || seen.has(source.file)) continue
    seen.set(source.file, source.text)
    for (const [, relative = ''] of source.text.matchAll(RELATIVE)) {
      queue.push(join(dirname(source.file), relative))
    }
  }
  return seen
}

// Hard rule 1. The mail hand-off never sends: nothing it imports may open a socket.
describe('the mail code', () => {
  it('imports nothing that opens a socket, anywhere in its graph', () => {
    const graph = graphFrom(MAIL_ENTRY)
    expect(graph.size).toBeGreaterThan(5)
    const offenders = [...graph].filter(([, text]) => SOCKETS.test(text)).map(([file]) => file)
    expect(offenders).toEqual([])
  })
})
