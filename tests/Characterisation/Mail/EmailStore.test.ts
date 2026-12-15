import { beforeEach, describe, expect, it } from 'vitest'
import {
  type Composing,
  DEFAULT_NOTE,
  DEFAULT_SUBJECT,
  type EmailStore,
  keepEmailSettings,
  keptEmailSettings,
  mailbox,
  openEmailStore
} from './rendererSubject'

const ANA = { fingerprint: 'fp-ana', label: 'Ana', email: 'ana@example.com' }
const TOMAS = { fingerprint: 'fp-t', label: 'Tomas', email: null }

const composing = (changes: Partial<Composing> = {}): Composing => ({
  entry: { name: 'a ↔ b' },
  recipientFps: ['fp-ana'],
  to: [ANA],
  ...changes
})

const openedDraft = (isCopied: boolean): unknown => ({
  ok: true,
  value: { kind: 'opened', path: '/out/x.diffbro', name: 'x.diffbro', isCopied, to: 'Ana' }
})
const refusal = (error: Record<string, unknown>): unknown => ({ ok: false, error })

let store: EmailStore

// Composes, sends and answers with how many times the caller was told a file exists.
async function sealedCount(answer: unknown, onSealed?: () => unknown): Promise<number> {
  let count = 0
  mailbox.answerWith(answer)
  store.compose(
    composing({
      onSealed: () => {
        count += 1
        return onSealed?.()
      }
    })
  )
  await store.send('')
  return count
}

beforeEach(() => {
  keepEmailSettings(null)
  store = openEmailStore()
})

describe('the message defaults', () => {
  it.each(['not json', 'null', '[]', '42', '{"subjectTemplate":7,"noteTemplate":null}'])(
    'start as shipped over %j',
    (kept) => {
      keepEmailSettings(kept)
      const fresh = openEmailStore()
      expect(fresh.subjectTemplate).toBe('Sealed diff: {name}')
      expect(fresh.noteTemplate).toBe('')
      expect(fresh.shouldReveal).toBe(true)
      expect(fresh.draft).toBeNull()
      expect(fresh.isSending).toBe(false)
    }
  )

  it('are a subject with a placeholder and no note', () => {
    expect(DEFAULT_SUBJECT).toBe('Sealed diff: {name}')
    expect(DEFAULT_NOTE).toBe('')
  })

  it('open again as they were kept, and reveal unless told not to', () => {
    keepEmailSettings('{"subjectTemplate":"S","noteTemplate":"N","revealAfterCreate":false}')
    const fresh = openEmailStore()
    expect([fresh.subjectTemplate, fresh.noteTemplate, fresh.shouldReveal]).toEqual([
      'S',
      'N',
      false
    ])
    keepEmailSettings('{"revealAfterCreate":"no"}')
    expect(openEmailStore().shouldReveal).toBe(true)
  })

  it('keep each change, and only the three of them', () => {
    store.setSubjectTemplate('Diff: {name}')
    store.setNoteTemplate('See attached.')
    store.setReveal(false)
    expect(keptEmailSettings()).toEqual({
      subjectTemplate: 'Diff: {name}',
      noteTemplate: 'See attached.',
      revealAfterCreate: false
    })
    expect(openEmailStore().subjectTemplate).toBe('Diff: {name}')
  })

  it('fall back when given what is not text, and reveal only on a plain yes', () => {
    store.setSubjectTemplate(42)
    store.setNoteTemplate(null)
    store.setReveal('yes')
    expect([store.subjectTemplate, store.noteTemplate, store.shouldReveal]).toEqual([
      DEFAULT_SUBJECT,
      DEFAULT_NOTE,
      false
    ])
    store.setReveal(true)
    expect(store.shouldReveal).toBe(true)
  })

  it('reset all at once', () => {
    store.setSubjectTemplate('custom')
    store.setNoteTemplate('custom')
    store.setReveal(false)
    store.resetTemplates()
    expect(keptEmailSettings()).toEqual({
      subjectTemplate: DEFAULT_SUBJECT,
      noteTemplate: DEFAULT_NOTE,
      revealAfterCreate: true
    })
  })
})

describe('composing a message', () => {
  // Refused before anything is asked of main, and the notice says who.
  it('is refused for a recipient with no address, and names them', () => {
    expect(store.compose(composing({ to: [ANA, TOMAS, { label: 'Ieva', email: '' }] }))).toBe(
      'refused'
    )
    expect(store.draft).toBeNull()
    expect(mailbox.notices()).toEqual([
      'No email address for Tomas, Ieva — add one under Security → Trusted keys.'
    ])
  })

  it('keeps nothing of a refused compose', async () => {
    store.compose(composing({ to: [TOMAS] }))
    await store.send('')
    expect(mailbox.requests()).toEqual([])
  })

  it('opens the dialog over copies of what it was given', () => {
    const given = composing()
    expect(store.compose(given)).toBe('opened')
    given.recipientFps.push('fp-other')
    given.to.push(TOMAS)
    expect(store.draft).toEqual({ recipientFps: ['fp-ana'], to: [ANA] })
    expect(mailbox.notices()).toEqual([])
  })

  it('opens with no recipients to show', () => {
    expect(store.compose({ entry: {}, recipientFps: [], to: [] })).toBe('opened')
    expect(store.draft).toEqual({ recipientFps: [], to: [] })
  })

  it('is dropped on cancel, with nothing sent after it', async () => {
    store.compose(composing())
    store.cancel()
    expect(store.draft).toBeNull()
    await store.send('')
    expect(mailbox.requests()).toEqual([])
  })

  // The entry is held outside the store's state; that makes a stale one the risk.
  it('sends the newest entry, never one left from an earlier compose', async () => {
    store.compose(composing({ entry: { name: 'first' } }))
    store.cancel()
    store.compose(composing({ entry: { name: 'second' } }))
    await store.send('')
    expect(mailbox.requests()).toEqual([
      [
        'mail:handoff',
        {
          entry: { name: 'second' },
          recipientFps: ['fp-ana'],
          subjectTemplate: DEFAULT_SUBJECT,
          shouldReveal: true,
          note: ''
        }
      ]
    ])
  })
})

describe('sending', () => {
  it('does nothing with no draft', async () => {
    await store.send('hi')
    expect(mailbox.requests()).toEqual([])
    expect(mailbox.notices()).toEqual([])
  })

  it('passes fingerprints, the template, the preference and the note, and never an address', async () => {
    store.setSubjectTemplate('Diff: {name}')
    store.setReveal(false)
    store.compose(composing({ recipientFps: ['fp-ana', 'fp-ruta'] }))
    await store.send('Have a look')
    expect(mailbox.requests()).toEqual([
      [
        'mail:handoff',
        {
          entry: { name: 'a ↔ b' },
          recipientFps: ['fp-ana', 'fp-ruta'],
          subjectTemplate: 'Diff: {name}',
          shouldReveal: false,
          note: 'Have a look'
        }
      ]
    ])
    expect(JSON.stringify(mailbox.requests())).not.toContain('ana@example.com')
  })

  it('ignores a second send while one is in flight', async () => {
    const release = mailbox.holdAnswers(openedDraft(true))
    store.compose(composing())
    const first = store.send('')
    expect(store.isSending).toBe(true)
    await store.send('')
    release()
    await first
    expect(store.isSending).toBe(false)
    expect(mailbox.requests()).toHaveLength(1)
  })

  it('closes the dialog and says the file is on the clipboard when the copy landed', async () => {
    expect(await sealedCount(openedDraft(true))).toBe(1)
    expect(store.draft).toBeNull()
    expect(mailbox.notices()).toEqual([
      'Your message is open in your mail app and x.diffbro is on the clipboard — paste it in.'
    ])
  })

  it('says to attach the file when the copy did not land', async () => {
    await sealedCount(openedDraft(false))
    expect(mailbox.notices()).toEqual([
      'Your message is open in your mail app. x.diffbro is saved — attach it from there.'
    ])
  })

  it('says so when the local copy could not be saved', async () => {
    await sealedCount(openedDraft(true), () => false)
    expect(mailbox.notices()).toEqual([
      'x.diffbro is on the clipboard and your message is open — but your own copy could not be saved, so this diff is not in your saved list.'
    ])
  })

  // Two cancels reach the store: the save dialog, which wrote nothing, and the
  // confirm, which comes after the write. Only the second carries a path.
  it('treats a cancel after the write as a share, and one before it as nothing', async () => {
    expect(
      await sealedCount({ ok: true, value: { kind: 'cancelled', path: '/out/x.diffbro' } })
    ).toBe(1)
    expect(store.draft).toBeNull()
    expect(mailbox.notices()).toEqual(['Nothing was opened. The sealed file is saved.'])
    store = openEmailStore()
    expect(await sealedCount({ ok: true, value: { kind: 'cancelled' } })).toBe(0)
    expect(store.draft).not.toBeNull()
    expect(mailbox.notices()).toEqual(['Cancelled — nothing was sealed or saved.'])
  })

  it('keeps the dialog open and tells nobody of a file when nothing was written', async () => {
    expect(await sealedCount(refusal({ code: 'unknown-recipient' }))).toBe(0)
    expect(store.draft).not.toBeNull()
    expect(mailbox.notices()).toEqual(['One of those recipients is no longer a trusted key.'])
  })

  it.each([
    ['bad-address', 'That address could not be used — check it under Security → Trusted keys.'],
    ['note-too-long', 'That note is too long for a mail link — shorten it and try again.'],
    ['no-mail-app', 'No mail app is set up to handle links on this machine.'],
    ['invalid-ttl', 'Rejected: shared diffs cannot live longer than a week.'],
    ['expired', 'This diff has already expired.'],
    ['something-new', 'Could not open your mail app.'],
    ['toString', 'Could not open your mail app.']
  ])('says why for %s', async (code, sentence) => {
    await sealedCount(refusal({ code }))
    expect(mailbox.notices()).toEqual([sentence])
  })

  it('says the identity key could not be unlocked', async () => {
    await sealedCount(refusal({ code: 'identity-unavailable' }))
    expect(mailbox.notices()[0]).toContain('identity key')
  })

  // A refusal past the write names the file, by its name or, without one, its path.
  it('names the written file in a refusal that left one', async () => {
    expect(
      await sealedCount(refusal({ code: 'no-mail-app', path: '/out/x.diffbro', name: 'x.diffbro' }))
    ).toBe(1)
    expect(store.draft).toBeNull()
    expect(mailbox.notices()).toEqual([
      'No mail app is set up to handle links on this machine. The sealed file is saved as x.diffbro.'
    ])
    store = openEmailStore()
    await sealedCount(refusal({ code: 'note-too-long', path: '/out/y.diffbro' }))
    expect(mailbox.notices()).toEqual([
      'That note is too long for a mail link — shorten it and try again. The sealed file is saved as /out/y.diffbro.'
    ])
  })

  it('says who has no address', async () => {
    await sealedCount(refusal({ code: 'no-address', who: ['Ana', 'Rūta'] }))
    expect(mailbox.notices()).toEqual(['No email address for Ana, Rūta.'])
    store = openEmailStore()
    await sealedCount(refusal({ code: 'no-address' }))
    expect(mailbox.notices()).toEqual(['No email address for .'])
  })

  it('reports a failed request and never hangs on it', async () => {
    mailbox.rejectRequests()
    store.compose(composing())
    await store.send('')
    expect(store.isSending).toBe(false)
    expect(store.draft).not.toBeNull()
    expect(mailbox.notices()).toEqual(['Could not open your mail app.'])
  })
})
