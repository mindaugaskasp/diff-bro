import { describe, expect, it } from 'vitest'
import { isClaudeUrl, isSafeExternalUrl, isSafeMailtoUrl } from './mainSubject'

describe('isClaudeUrl — the claude.ai open allowlist', () => {
  it('accepts claude.ai and its subdomains over https', () => {
    for (const url of [
      'https://claude.ai',
      'https://claude.ai/',
      'https://claude.ai/artifacts/abc-123',
      'https://www.claude.ai/chat/xyz',
      'https://app.claude.ai/foo?bar=1#frag'
    ]) {
      expect(isClaudeUrl(url)).toBe(true)
    }
  })

  it('rejects look-alike hosts and userinfo tricks', () => {
    for (const url of [
      'https://claude.ai.evil.com/x',
      'https://notclaude.ai/x',
      'https://evil-claude.ai.attacker.com',
      'https://claude.ai@evil.com',
      'https://evil.com/https://claude.ai',
      'https://xn--claude.ai'
    ]) {
      expect(isClaudeUrl(url)).toBe(false)
    }
  })

  it('rejects non-https schemes and junk', () => {
    for (const url of [
      'http://claude.ai',
      'ftp://claude.ai',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'claude.ai',
      '',
      null,
      undefined,
      42
    ]) {
      expect(isClaudeUrl(url)).toBe(false)
    }
  })

  it('reads the host as the URL parser does: any casing, any port, surrounding blanks', () => {
    expect(isClaudeUrl('HTTPS://CLAUDE.AI')).toBe(true)
    expect(isClaudeUrl('https://claude.ai:8443/')).toBe(true)
    expect(isClaudeUrl('  https://claude.ai  ')).toBe(true)
    expect(isClaudeUrl('https://ＣＬＡＵＤＥ.ai')).toBe(true)
    expect(isClaudeUrl(String.raw`https://claude.ai\@evil.com`)).toBe(true)
  })

  it('lets credentials ride along when the host itself is claude.ai', () => {
    expect(isClaudeUrl('https://user:pass@claude.ai/')).toBe(true)
  })

  it('refuses a trailing-dot host and a percent-encoded dot that decodes to another host', () => {
    expect(isClaudeUrl('https://claude.ai./')).toBe(false)
    expect(isClaudeUrl('https://claude.ai%2eevil.com')).toBe(false)
  })

  // Corrected with the conversion: the legacy check read an object or an
  // array through its text, then main handed the raw value on.
  it('refuses anything that is not a string, whatever its text spells', () => {
    expect(isClaudeUrl({ toString: (): string => 'https://claude.ai' })).toBe(false)
    expect(isClaudeUrl(['https://claude.ai'])).toBe(false)
    expect(isClaudeUrl({})).toBe(false)
  })
})

describe('isSafeExternalUrl — a URL snippet’s link', () => {
  it('allows ordinary web links', () => {
    for (const url of [
      'https://example.com',
      'http://localhost:3000/path?q=1#frag',
      'https://sub.example.co.uk/a/b',
      'https://example.com/ünïcode'
    ]) {
      expect(isSafeExternalUrl(url), url).toBe(true)
    }
  })

  it('refuses every scheme that is not http(s)', () => {
    for (const url of [
      'file:///etc/passwd',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'smb://server/share',
      'ftp://example.com/a',
      'mailto:someone@example.com',
      'ms-msdt:/id',
      'x-apple-shortcuts://run'
    ]) {
      expect(isSafeExternalUrl(url), url).toBe(false)
    }
  })

  it('refuses junk, empties and non-strings', () => {
    for (const bad of ['', '   ', 'not a url', '//example.com', undefined, null, 42, {}]) {
      expect(isSafeExternalUrl(bad), JSON.stringify(bad)).toBe(false)
    }
  })

  it('refuses an absurdly long URL rather than handing it to the OS', () => {
    expect(isSafeExternalUrl(`https://example.com/${'a'.repeat(5000)}`)).toBe(false)
  })

  it('is not fooled by casing or leading whitespace', () => {
    expect(isSafeExternalUrl('  JavaScript:alert(1)')).toBe(false)
    expect(isSafeExternalUrl('HTTPS://example.com')).toBe(true)
  })

  it('caps the trimmed text at 2048 characters', () => {
    const atCap = `https://${'a'.repeat(2040)}`
    expect(isSafeExternalUrl(atCap)).toBe(true)
    expect(isSafeExternalUrl(`${atCap}a`)).toBe(false)
    expect(isSafeExternalUrl(`   ${atCap}   `)).toBe(true)
  })

  it('judges the scheme after the parser drops tabs and newlines inside it', () => {
    expect(isSafeExternalUrl('java\nscript:alert(1)')).toBe(false)
    expect(isSafeExternalUrl('java\tscript:alert(1)')).toBe(false)
    expect(isSafeExternalUrl('https://exa\nmple.com')).toBe(true)
    expect(isSafeExternalUrl('\thttps://example.com')).toBe(true)
  })

  it('accepts what the parser reads as http(s), credentials and a slash-less form included', () => {
    expect(isSafeExternalUrl('https:example.com')).toBe(true)
    expect(isSafeExternalUrl('http://user:pass@example.com')).toBe(true)
  })
})

describe('isSafeMailtoUrl — the mail hand-off fence', () => {
  it('accepts a mailto: with recipients, subject and body', () => {
    expect(isSafeMailtoUrl('mailto:a@b.co')).toBe(true)
    expect(isSafeMailtoUrl('mailto:a@b.co,c@d.co?subject=Hi&body=There')).toBe(true)
    expect(isSafeMailtoUrl('mailto:a%40b.co')).toBe(true)
  })

  it('rejects an attach parameter in any casing', () => {
    expect(isSafeMailtoUrl('mailto:a@b.co?attach=/etc/passwd')).toBe(false)
    expect(isSafeMailtoUrl('mailto:a@b.co?ATTACH=/etc/passwd')).toBe(false)
    expect(isSafeMailtoUrl('mailto:a@b.co?attachment=/etc/passwd')).toBe(false)
    expect(isSafeMailtoUrl('mailto:a@b.co?subject=Hi&attach=~/.ssh/id_rsa')).toBe(false)
  })

  it('rejects every scheme but mailto:', () => {
    for (const url of [
      'https://example.com',
      'http://example.com',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'mailto',
      'a@b.co',
      '',
      null,
      undefined,
      42
    ]) {
      expect(isSafeMailtoUrl(url), String(url)).toBe(false)
    }
  })

  it('rejects a malformed percent-escape rather than handing it to the OS', () => {
    expect(isSafeMailtoUrl('mailto:a%ZZb.co')).toBe(false)
  })

  it('rejects a mailto: with no addressee', () => {
    expect(isSafeMailtoUrl('mailto:')).toBe(false)
    expect(isSafeMailtoUrl('mailto:?subject=Hi')).toBe(false)
  })

  it('rejects embedded control characters', () => {
    expect(isSafeMailtoUrl('mailto:a@b.co?subject=Hi\r\nBcc: x')).toBe(false)
  })

  it('rejects an over-long URL', () => {
    expect(isSafeMailtoUrl(`mailto:a@b.co?body=${'x'.repeat(5000)}`)).toBe(false)
  })
})

describe('isSafeMailtoUrl — the edges of the fence', () => {
  it('caps the URL at 4000 characters', () => {
    const head = 'mailto:a@b.co?body='
    expect(isSafeMailtoUrl(head + 'x'.repeat(4000 - head.length))).toBe(true)
    expect(isSafeMailtoUrl(head + 'x'.repeat(4001 - head.length))).toBe(false)
  })

  it('reads the scheme in any casing and allows surrounding spaces', () => {
    expect(isSafeMailtoUrl('MAILTO:a@b.co')).toBe(true)
    expect(isSafeMailtoUrl('  mailto:a@b.co  ')).toBe(true)
  })

  it('refuses a control character even where trimming would have removed it', () => {
    expect(isSafeMailtoUrl('\nmailto:a@b.co')).toBe(false)
    expect(isSafeMailtoUrl('mailto:a@b.co\n')).toBe(false)
    expect(isSafeMailtoUrl('\tmailto:a@b.co')).toBe(false)
    expect(isSafeMailtoUrl('mailto:a@b.co\u007f')).toBe(false)
    expect(isSafeMailtoUrl('mailto:a@b.co\u0000')).toBe(false)
  })

  it('refuses attach however the key is spelled on the wire', () => {
    expect(isSafeMailtoUrl('mailto:a@b.co?%61ttach=x')).toBe(false)
    expect(isSafeMailtoUrl('mailto:a@b.co?at%74ach=x')).toBe(false)
    expect(isSafeMailtoUrl('mailto:a@b.co?Attachment=x')).toBe(false)
    expect(isSafeMailtoUrl('mailto:a@b.co?attach')).toBe(false)
    expect(isSafeMailtoUrl('mailto:a@b.co?&attach=')).toBe(false)
  })

  it('refuses a fragment that names attach, plain or encoded', () => {
    expect(isSafeMailtoUrl('mailto:a@b.co#attach=x')).toBe(false)
    expect(isSafeMailtoUrl('mailto:a@b.co#%61ttach')).toBe(false)
    expect(isSafeMailtoUrl('mailto:a@b.co#see-attachment')).toBe(false)
  })

  it('matches a query key exactly, so a longer key and the word as a value pass', () => {
    expect(isSafeMailtoUrl('mailto:a@b.co?attachments=x')).toBe(true)
    expect(isSafeMailtoUrl('mailto:a@b.co?subject=attach')).toBe(true)
    expect(isSafeMailtoUrl('mailto:a@b.co?body=see%20attachment')).toBe(true)
    expect(isSafeMailtoUrl('mailto:a@b.co?body=x#frag')).toBe(true)
  })

  it('takes any path holding an @ as an addressee', () => {
    expect(isSafeMailtoUrl('mailto:@')).toBe(true)
    expect(isSafeMailtoUrl('mailto:%40')).toBe(true)
  })

  it('passes a malformed escape in the query, which is never decoded', () => {
    expect(isSafeMailtoUrl('mailto:a@b.co?body=%ZZ')).toBe(true)
  })

  it('throws, rather than refusing, on a malformed escape in the fragment', () => {
    expect(() => isSafeMailtoUrl('mailto:a@b.co#%ZZ')).toThrow(URIError)
  })
})

describe('isSafeMailtoUrl — recipient-less opt-in', () => {
  it('refuses an address-less mailto by default', () => {
    expect(isSafeMailtoUrl('mailto:?subject=Key')).toBe(false)
  })

  it('accepts one only with allowEmptyAddressee', () => {
    expect(isSafeMailtoUrl('mailto:?subject=Key', true)).toBe(true)
  })

  it('still refuses attach with the opt-in', () => {
    expect(isSafeMailtoUrl('mailto:?attach=/etc/passwd', true)).toBe(false)
  })

  it('a non-empty, non-address path stays refused with the opt-in', () => {
    expect(isSafeMailtoUrl('mailto:garbage?subject=k', true)).toBe(false)
  })

  it('an addressed url passes with the flag exactly as without', () => {
    expect(isSafeMailtoUrl('mailto:a@b.se?subject=k', true)).toBe(true)
  })

  it('takes only true as the opt-in', () => {
    expect(isSafeMailtoUrl('mailto:?subject=k', 'yes')).toBe(false)
    expect(isSafeMailtoUrl('mailto:?subject=k', 1)).toBe(false)
  })

  it('accepts a bare mailto: with the opt-in', () => {
    expect(isSafeMailtoUrl('mailto:', true)).toBe(true)
  })

  it('keeps every other refusal with the opt-in', () => {
    expect(isSafeMailtoUrl('mailto:?subject=k\r\nBcc: x', true)).toBe(false)
    expect(isSafeMailtoUrl(`mailto:?body=${'x'.repeat(5000)}`, true)).toBe(false)
    expect(isSafeMailtoUrl('https://example.com', true)).toBe(false)
    expect(isSafeMailtoUrl('mailto:#attach', true)).toBe(false)
  })
})
