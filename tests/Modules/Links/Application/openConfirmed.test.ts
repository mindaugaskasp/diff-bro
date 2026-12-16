import { describe, expect, it } from 'vitest'
import { isSafeExternalUrl } from '../../../../src/Modules/Links/Application/isSafeExternalUrl'
import type { LinkPorts } from '../../../../src/Modules/Links/Application/LinkPorts'
import { openConfirmed } from '../../../../src/Modules/Links/Application/openConfirmed'

function portsSaying(isYes: boolean): { ports: LinkPorts; shown: string[]; opened: string[] } {
  const shown: string[] = []
  const opened: string[] = []
  const ports: LinkPorts = {
    isConfirmed: (_caller, ask) => {
      shown.push(ask.detail)
      return Promise.resolve(isYes)
    },
    openExternal: (url) => {
      opened.push(url)
      return Promise.resolve()
    },
    translate: (key) => key
  }
  return { ports, shown, opened }
}

const RULE = { isAllowed: isSafeExternalUrl, messageKey: 'dialog.openLink', detail: String }

describe('openConfirmed', () => {
  it('shows and opens the URL as the parser reads it, its host in punycode', async () => {
    const { ports, shown, opened } = portsSaying(true)
    const typed = '  https://раypal.com/sign in  '
    expect(await openConfirmed(ports, null, typed, RULE)).toEqual({ ok: true, value: 'opened' })
    expect(shown).toEqual(['https://xn--ypal-43d9g.com/sign%20in'])
    expect(opened).toEqual(shown)
  })

  it('opens nothing when the person declines', async () => {
    const { ports, opened } = portsSaying(false)
    expect(await openConfirmed(ports, null, 'https://example.com', RULE)).toEqual({
      ok: true,
      value: 'canceled'
    })
    expect(opened).toEqual([])
  })

  it('asks nothing for a URL the rule refuses', async () => {
    const { ports, shown } = portsSaying(true)
    expect(await openConfirmed(ports, null, 'file:///etc/passwd', RULE)).toEqual({
      ok: false,
      error: 'not-allowed'
    })
    expect(shown).toEqual([])
  })
})
