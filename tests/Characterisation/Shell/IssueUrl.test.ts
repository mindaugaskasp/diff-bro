import { describe, expect, it } from 'vitest'
import { ISSUE_FORM, type IssueRequest, MAX_URL, buildIssueUrl } from './mainSubject'

const build = (request: IssueRequest = {}): string =>
  buildIssueUrl({
    appVersion: '0.4.0',
    platform: 'darwin arm64',
    homeDir: '/Users/jane',
    ...request
  })

const parse = (request?: IssueRequest): URL => new URL(build(request))

function titleOf(request: IssueRequest): string {
  const title = parse(request).searchParams.get('title')
  if (title === null) throw new Error('no title')
  return title
}

function bodyOf(request: IssueRequest): string {
  const body = parse(request).searchParams.get('body')
  if (body === null) throw new Error('no body')
  return body
}

describe('buildIssueUrl — the address is fixed', () => {
  it('always targets the project issue form, whatever the title says', () => {
    for (const title of [
      'plain',
      'https://evil.example/steal',
      '../../../other/repo/issues/new',
      'x#@evil.example'
    ]) {
      const url = parse({ title })
      expect(`${url.origin}${url.pathname}`).toBe(ISSUE_FORM)
    }
  })

  it('cannot smuggle extra query parameters out of the title', () => {
    const url = parse({ title: 'boom&labels=bug&assignees=someone' })
    expect(url.searchParams.get('labels')).toBeNull()
    expect(url.searchParams.get('assignees')).toBeNull()
    expect(url.searchParams.get('title')).toBe('boom&labels=bug&assignees=someone')
  })

  it('cannot smuggle a fragment', () => {
    expect(parse({ title: 'boom#anchor' }).hash).toBe('')
  })
})

describe('buildIssueUrl — nothing adds a parameter or a fragment', () => {
  it('starts with the fixed form and a query', () => {
    expect(build({ title: 'boom' }).startsWith(`${ISSUE_FORM}?`)).toBe(true)
  })

  it('carries title and body only, whatever the title, version or platform hold', () => {
    const url = parse({
      title: 'a&body=x&labels=bug#frag',
      appVersion: '1&title=x#frag',
      platform: 'linux&assignees=me#top'
    })
    expect([...url.searchParams.keys()]).toEqual(['title', 'body'])
    expect(url.searchParams.getAll('body')).toHaveLength(1)
    expect(url.hash).toBe('')
  })

  it('keeps percent-escapes in the title literal', () => {
    expect(titleOf({ title: '%26labels%3Dbug%23x' })).toBe('%26labels%3Dbug%23x')
  })

  it('has no fragment and no title when called bare', () => {
    const url = new URL(buildIssueUrl())
    expect(url.hash).toBe('')
    expect([...url.searchParams.keys()]).toEqual(['body'])
  })
})

describe('buildIssueUrl — the title', () => {
  it('prefills the error message', () => {
    expect(titleOf({ title: 'Cannot read sheet 3' })).toBe('Cannot read sheet 3')
  })

  it('anonymises the message before it ever reaches the URL', () => {
    const title = titleOf({ title: 'Failed to parse /Users/jane/Clients/Acme/payroll.xlsx' })
    expect(title).toBe('Failed to parse ~/…/<file>.xlsx')
    expect(title).not.toContain('Acme')
    expect(title).not.toContain('payroll')
  })

  it('flattens newlines and control characters to single spaces', () => {
    expect(titleOf({ title: 'line one\n\tline two end' })).toBe('line one line two end')
  })

  it('truncates a long title rather than rejecting it', () => {
    const title = titleOf({ title: 'x'.repeat(500) })
    expect(title.length).toBeLessThanOrEqual(120)
    expect(title.endsWith('…')).toBe(true)
  })

  it('omits the title entirely when there is no error to report', () => {
    expect(parse({}).searchParams.has('title')).toBe(false)
    expect(parse({ title: '   ' }).searchParams.has('title')).toBe(false)
  })

  it('ignores a title that is not a string', () => {
    for (const title of [42, null, {}, ['a'], (): string => 'x']) {
      expect(parse({ title }).searchParams.has('title')).toBe(false)
    }
  })
})

describe('buildIssueUrl — what the title loses', () => {
  it('anonymises a URL path, an address and an email', () => {
    expect(titleOf({ title: 'see https://evil.example/a?b=c#d and 10.0.0.1' })).toBe(
      'see https://evil.example/<path> and <ip>'
    )
    expect(titleOf({ title: 'signed by jane.doe@acme-corp.com' })).toBe('signed by <email>')
  })

  it('folds a Windows home dir and another account’s home', () => {
    expect(
      titleOf({ title: String.raw`C:\Users\jane\x`, homeDir: String.raw`C:\Users\jane` })
    ).toBe(String.raw`~\x`)
    expect(titleOf({ title: '/Users/bob/Documents' })).toBe('/Users/<user>/Documents')
  })

  it('flattens a header break, C1 controls, a bidi override and a line separator', () => {
    expect(titleOf({ title: 'line\r\nBcc: x' })).toBe('line Bcc: x')
    expect(titleOf({ title: 'x\u0000y\u0085z\u2028w' })).toBe('x y z w')
    expect(titleOf({ title: 'a\u202eb' })).toBe('a b')
  })

  it('trims, and drops a title of invisible characters only', () => {
    expect(titleOf({ title: '  padded  ' })).toBe('padded')
    expect(parse({ title: '\u200b' }).searchParams.has('title')).toBe(false)
  })

  it('keeps 120 characters whole and cuts 121 to 119 and an ellipsis', () => {
    expect(titleOf({ title: 'y'.repeat(120) })).toBe('y'.repeat(120))
    expect(titleOf({ title: 'y'.repeat(121) })).toBe(`${'y'.repeat(119)}…`)
  })

  it('redacts before it flattens, so an invisible character hides an email or an address', () => {
    expect(titleOf({ title: 'mail jane.doe\u200b@acme-corp.com' })).toBe(
      'mail jane.doe @acme-corp.com'
    )
    expect(titleOf({ title: 'host 192.168\u200b.1.44' })).toBe('host 192.168 .1.44')
  })

  it('cuts by UTF-16 unit, so a split emoji reads back as a replacement character', () => {
    expect(titleOf({ title: '😀'.repeat(100) })).toBe(`${'😀'.repeat(59)}\ufffd…`)
  })
})

describe('buildIssueUrl — the body', () => {
  it('carries the version and platform so a report is diagnosable', () => {
    const body = bodyOf({ title: 'boom' })
    expect(body).toContain('0.4.0')
    expect(body).toContain('darwin arm64')
  })

  it('leaves a steps-to-reproduce section and asks for the log', () => {
    const body = bodyOf({})
    expect(body).toContain('Steps to reproduce')
    expect(body).toMatch(/log/i)
  })

  it('repeats only the already-anonymised title, never the raw message', () => {
    const body = bodyOf({ title: 'boom at /Users/jane/Secret/plan.csv' })
    expect(body).toContain('~/…/<file>.csv')
    expect(body).not.toContain('Secret')
  })

  it('is the fixed template, with a placeholder where no title was given', () => {
    expect(bodyOf({})).toBe(
      [
        '### What happened',
        '',
        '_Describe the problem here._',
        '',
        '### Steps to reproduce',
        '',
        '1. ',
        '',
        '### Environment',
        '',
        '- Diff Bro 0.4.0',
        '- darwin arm64',
        '',
        '### Log',
        '',
        'Paste the log here — the error dialog has a Copy log button.',
        ''
      ].join('\n')
    )
  })

  it('says unknown for a missing version and platform', () => {
    const body = new URL(buildIssueUrl({ title: 'boom' })).searchParams.get('body')
    expect(body).toContain('- Diff Bro unknown\n- unknown')
  })
})

describe('buildIssueUrl — length', () => {
  it('stays under the browser-safe URL limit even for a worst-case title', () => {
    const url = build({ title: '中'.repeat(400) })
    expect(url.length).toBeLessThanOrEqual(MAX_URL)
  })

  it('falls back to a minimal body rather than dropping the title', () => {
    const request = { title: '中'.repeat(400) }
    expect(titleOf(request).length).toBeGreaterThan(0)
    expect(bodyOf(request)).toContain('0.4.0')
    expect(bodyOf(request)).not.toContain('Steps to reproduce')
  })

  it('keeps the full body for an ordinary title', () => {
    expect(bodyOf({ title: 'Cannot read sheet 3' })).toContain('Steps to reproduce')
  })

  it('makes the minimal body the environment alone', () => {
    expect(bodyOf({ title: '中'.repeat(400) })).toBe(
      '### Environment\n\n- Diff Bro 0.4.0\n- darwin arm64'
    )
  })

  it('caps only the title: an over-long platform passes the limit', () => {
    expect(build({ platform: 'x'.repeat(3000) }).length).toBeGreaterThan(MAX_URL)
  })
})

describe('buildIssueUrl — robustness', () => {
  it('works with no arguments at all', () => {
    expect(buildIssueUrl()).toContain(ISSUE_FORM)
  })

  it('tolerates a missing version and platform', () => {
    expect(() => new URL(buildIssueUrl({ title: 'boom' }))).not.toThrow()
  })
})
