import { describe, expect, it } from 'vitest'
import {
  type Built,
  MAX_MAILTO_LENGTH,
  type Message,
  bodyText,
  buildMailto,
  fillTemplate,
  headerText,
  isSafeMailtoUrl,
  isValidEmail,
  keyMessage,
  normalizeEmail
} from './subject'

const REFUSED: Built = { kind: 'refused', code: 'bad-address' }

function urlOf(message: Message): string {
  const built = buildMailto(message)
  if (built.kind !== 'built') throw new Error(`not built: ${built.code}`)
  return built.url
}

const paramsOf = (message: Message): URLSearchParams => new URL(urlOf(message)).searchParams

describe('an email address', () => {
  // A stored address must never be able to become a second header in the URL.
  it.each([
    'a@b.co\r\nBcc: evil@x.com',
    'a@b.co\nBcc: evil@x.com',
    'a@b.co\rBcc: evil@x.com',
    'a@b.co\u0000',
    'a\u007f@b.co',
    'a\tb@c.co'
  ])('is refused with a control character: %j', (address) => {
    expect(isValidEmail(address)).toBe(false)
  })

  it.each([
    'a@b.co,evil@x.com',
    'a@b.co;evil@x.com',
    'Ana <ana@b.co>',
    'a@b.co evil@x.com',
    '"a"@b.co',
    'a\\b@c.co'
  ])('is refused when it could be two recipients: %j', (address) => {
    expect(isValidEmail(address)).toBe(false)
  })

  // Bidi overrides and invisible separators pass every other check, then draw
  // the address reversed in the confirm box the user reads.
  it.each([
    '\u202eana@example.com',
    'ana\u200b@example.com',
    'ana@exam\u2066ple.com',
    'ana\ufeff@example.com'
  ])('is refused with a deceptive character: %j', (address) => {
    expect(isValidEmail(address)).toBe(false)
  })

  it.each([
    '',
    '   ',
    'nope',
    '@example.com',
    'a@',
    'a@@b.co',
    'a@b',
    'a@b..co',
    '.a@b.co',
    'a.@b.co',
    'a..b@c.co',
    'a@-b.co',
    'a@b-.co',
    'a@b.c-',
    'a@.b.co',
    null,
    undefined,
    42,
    {}
  ])('is refused when malformed: %j', (address) => {
    expect(isValidEmail(address)).toBe(false)
  })

  it('is capped at 254 characters, and its local part at 64', () => {
    expect(isValidEmail(`${'a'.repeat(64)}@b.co`)).toBe(true)
    expect(isValidEmail(`${'a'.repeat(65)}@b.co`)).toBe(false)
    const domain = `${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}`
    expect(isValidEmail(`${'a'.repeat(58)}@${domain}.co`)).toBe(true)
    expect(isValidEmail(`${'a'.repeat(60)}@${domain}.co`)).toBe(false)
  })

  it.each([
    'ana@example.com',
    'ana.petrauskas@example.co.uk',
    'ci-bot+diffs@sub.example.org',
    'a@b.co',
    'A@B.CO',
    'x@1.2'
  ])('is accepted: %s', (address) => {
    expect(isValidEmail(address)).toBe(true)
  })

  it('is read with the whitespace a paste carries trimmed off', () => {
    expect(isValidEmail('\ufeffana@example.com')).toBe(true)
    expect(isValidEmail('  ana@example.com \n')).toBe(true)
    expect(normalizeEmail('  ana@example.com  ')).toBe('ana@example.com')
    expect(normalizeEmail(42)).toBe('')
    expect(normalizeEmail(null)).toBe('')
  })
})

describe('text bound for a header or a body', () => {
  it('has its control characters collapsed in a header, each run to one space', () => {
    expect(headerText('Sealed diff\r\nBcc: evil@x.com')).toBe('Sealed diff Bcc: evil@x.com')
    expect(headerText('a\u0000\u0001\u001fb\u007fc')).toBe('a b c')
    expect(headerText('a\tb')).toBe('a b')
  })

  it('loses deceptive characters in a header, with nothing left in their place', () => {
    expect(headerText('a\u202eb\u200bc\ufeff')).toBe('abc')
  })

  it('is trimmed and capped, at 200 for a header unless told otherwise', () => {
    expect(headerText('  hi  ')).toBe('hi')
    expect(headerText('x'.repeat(500))).toHaveLength(200)
    expect(headerText('x'.repeat(500), 7)).toBe('xxxxxxx')
    expect(headerText(null)).toBe('')
    expect(headerText(undefined)).toBe('')
    expect(headerText(42)).toBe('42')
  })

  it('keeps its newlines in a body, as LF, and loses every other control', () => {
    expect(bodyText('one\ntwo')).toBe('one\ntwo')
    expect(bodyText('one\r\ntwo\rthree')).toBe('one\ntwo\nthree')
    expect(bodyText('one\u0000two\tthree\u007f!')).toBe('one two three !')
    expect(bodyText('a\u202eb')).toBe('a\u202eb')
  })

  it('is trimmed and capped, at 2000 for a body unless told otherwise', () => {
    expect(bodyText('\n  hi \n')).toBe('hi')
    expect(bodyText('x'.repeat(5000))).toHaveLength(2000)
    expect(bodyText('x'.repeat(50), 5)).toBe('xxxxx')
    expect(bodyText(undefined)).toBe('')
  })
})

describe('a mailto: URL', () => {
  it('is refused for an address that does not validate, or for none', () => {
    expect(buildMailto({ to: ['a@b.co\r\nBcc: evil@x.com'] })).toEqual(REFUSED)
    expect(buildMailto({ to: [] })).toEqual(REFUSED)
    expect(buildMailto({ to: ['ana@example.com', 'nope'] })).toEqual(REFUSED)
    expect(buildMailto({ to: ['ana@example.com', ''] })).toEqual(REFUSED)
    expect(buildMailto({ to: ['a@b.co,c@d.co'] })).toEqual(REFUSED)
    expect(buildMailto({})).toEqual(REFUSED)
    expect(buildMailto()).toEqual(REFUSED)
  })

  it('is refused unaddressed unless the caller says so, and a bad address even then', () => {
    expect(buildMailto({ to: [], subject: 'x' })).toEqual(REFUSED)
    expect(buildMailto({ to: ['not-an-email'], isUnaddressedAllowed: true })).toEqual(REFUSED)
    expect(urlOf({ to: [], subject: 'My key', isUnaddressedAllowed: true })).toBe(
      'mailto:?subject=My%20key'
    )
    expect(urlOf({ to: ['', '  '], isUnaddressedAllowed: true })).toBe('mailto:')
    expect(urlOf({ to: ['ana@example.com'], subject: 'k', isUnaddressedAllowed: true })).toBe(
      'mailto:ana@example.com?subject=k'
    )
  })

  // User text must never be able to become a second parameter.
  it('carries &, ?, # and = in a subject or a note as text', () => {
    const subject = paramsOf({ to: ['a@b.co'], subject: 'a&b?c#d=e' })
    expect([...subject.keys()]).toEqual(['subject'])
    expect(subject.get('subject')).toBe('a&b?c#d=e')
    const note = paramsOf({ to: ['a@b.co'], body: 'hi&attach=/etc/passwd&bcc=x@y.co' })
    expect([...note.keys()]).toEqual(['body'])
    expect(isSafeMailtoUrl(urlOf({ to: ['a@b.co'], body: 'hi&attach=/etc/passwd' }))).toBe(true)
  })

  it('is refused past 4000 characters, which a long recipient list reaches', () => {
    expect(MAX_MAILTO_LENGTH).toBe(4000)
    const many = Array.from(
      { length: 40 },
      (_unused, index) => `${'r'.repeat(50)}${String(index)}@${'d'.repeat(60)}.com`
    )
    expect(buildMailto({ to: many })).toEqual({ kind: 'refused', code: 'too-long' })
  })

  it('cuts a long note to its cap and is not refused for it', () => {
    const url = urlOf({ to: ['a@b.co'], body: 'x'.repeat(MAX_MAILTO_LENGTH * 2) })
    expect(url).toHaveLength('mailto:a@b.co?body='.length + 2000)
  })

  it('addresses one recipient or several, trimmed, with @ left as it is', () => {
    expect(urlOf({ to: ['ana@example.com'] })).toBe('mailto:ana@example.com')
    expect(urlOf({ to: [' ana@example.com ', 'ruta+x@example.com'] })).toBe(
      'mailto:ana@example.com,ruta%2Bx@example.com'
    )
    expect(urlOf({ to: 'ana@example.com' })).toBe('mailto:ana@example.com')
  })

  it('writes a space as %20 and never as a plus, and leaves out an empty part', () => {
    expect(
      urlOf({ to: ['a@b.co'], subject: 'Sealed diff: a ↔ b', body: 'Rūta\nsays hi + more' })
    ).toBe(
      'mailto:a@b.co?subject=Sealed%20diff%3A%20a%20%E2%86%94%20b&body=R%C5%ABta%0Asays%20hi%20%2B%20more'
    )
    expect(urlOf({ to: ['a@b.co'], subject: '   ', body: '' })).toBe('mailto:a@b.co')
    expect(paramsOf({ to: ['a@b.co'], body: 'Rūta\nsays hi' }).get('body')).toBe('Rūta\nsays hi')
  })

  it('is always one the policy accepts', () => {
    expect(isSafeMailtoUrl(urlOf({ to: ['a@b.co'], subject: 'Sealed diff: a ↔ b' }))).toBe(true)
    const unaddressed = urlOf({ to: [], subject: 'k', isUnaddressedAllowed: true })
    expect(isSafeMailtoUrl(unaddressed)).toBe(false)
    expect(isSafeMailtoUrl(unaddressed, true)).toBe(true)
  })
})

describe('the message texts', () => {
  it('fill both placeholders of a subject, every time each occurs', () => {
    expect(fillTemplate({ template: '{name} ({expires}) {name}', name: 'x', expires: 'Wed' })).toBe(
      'x (Wed) x'
    )
  })

  it('blank a placeholder with nothing to put in it, and an absent template', () => {
    expect(fillTemplate({ template: '{name}|{expires}', name: undefined })).toBe('|')
    expect(fillTemplate({ name: 'x' })).toBe('')
    expect(fillTemplate({ template: '{other}' })).toBe('{other}')
  })

  it('flatten the control characters a diff name could carry, and cap the subject', () => {
    expect(fillTemplate({ template: '{name}', name: 'a\r\nBcc: x@y.co' })).toBe('a Bcc: x@y.co')
    expect(fillTemplate({ template: '{name}', name: 'x'.repeat(500) })).toHaveLength(200)
  })

  it('wrap a public key with its label, its fingerprint and how to import it', () => {
    expect(keyMessage('Ana laptop', 'ab12cd34')).toEqual({
      subject: 'My Diff Bro key — Ana laptop',
      body:
        'My Diff Bro public key is attached — paste it from the clipboard if it is not.\n\n' +
        'Import it in Diff Bro via Security → Add Trusted Key.\n\n' +
        'Verify the fingerprint with me before trusting it: ab12cd34'
    })
  })

  it('stay sane without a label or a fingerprint', () => {
    expect(keyMessage('', 'ab12').subject).toBe('My Diff Bro key')
    expect(keyMessage(undefined, undefined).subject).toBe('My Diff Bro key')
    expect(keyMessage(undefined, undefined).body.endsWith('before trusting it:')).toBe(true)
  })

  it('cannot carry a header out of a hostile label', () => {
    const { subject } = keyMessage('x\r\nBcc: a@b.c', 'f')
    expect(subject).toBe('My Diff Bro key — x Bcc: a@b.c')
    expect(urlOf({ to: [], subject, isUnaddressedAllowed: true })).not.toMatch(/%0d|%0a/i)
  })
})
