import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ToolJwt from '../../../../../src/Modules/TextTools/Renderer/Jwt/ToolJwt.vue'
import { TOOL_OUTPUT_OFFER } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/toolOutputOffer'
import {
  type Panel,
  buttonNamed,
  clipboard,
  isTicked,
  mountPart,
  copyText,
  press,
  textOf,
  typeInto
} from '../ToolPanel/toolPanel'

const NOW_SECONDS = 1_753_880_400

const segmentOf = (part: unknown): string =>
  btoa(JSON.stringify(part)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')

const tokenOf = (header: unknown, payload: unknown): string =>
  `${segmentOf(header)}.${segmentOf(payload)}.signature`

async function paste(panel: Panel, token: string): Promise<void> {
  await typeInto(panel, 'textarea.tj-in', token)
}

const pills = (panel: Panel): string[] => panel.findAll('.tj-pill').map((pill) => textOf(pill))

beforeEach(() => {
  vi.useFakeTimers({ now: NOW_SECONDS * 1000 })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('ToolJwt', () => {
  it('shows nothing for no token, and offers an empty payload', () => {
    const panel = mountPart(ToolJwt, { copyText, isCompact: true })
    expect(panel.find('.tj').classList.contains('compact')).toBe(true)
    expect(panel.root.querySelector('.tj-err')).toBeNull()
    expect(panel.root.querySelector('.tj-summary')).toBeNull()
    expect(TOOL_OUTPUT_OFFER.value?.read()).toBe('')
  })

  it('says what is wrong with text that is no token', async () => {
    const panel = mountPart(ToolJwt, { copyText })
    await paste(panel, 'nodots')
    expect(textOf(panel.find('.tj-err'))).toBe('Not a JWT — expected header.payload.signature.')
    await paste(panel, '!!.??.sig')
    expect(textOf(panel.find('.tj-err'))).toBe('Could not decode the header or payload.')
  })

  it('decodes a live token: its algorithm, its time claims and both parts', async () => {
    const panel = mountPart(ToolJwt, { copyText })
    const payload = { sub: 'ana', iat: NOW_SECONDS, exp: NOW_SECONDS + 3600 }
    await paste(panel, tokenOf({ alg: 'HS256' }, payload))
    expect(textOf(panel.find('.tj-badge'))).toBe('HS256')
    expect(pills(panel)).toEqual(['Not expired'])
    const claims = panel.findAll('.tj-claim').map((claim) => textOf(claim.querySelector('.tj-ck')))
    expect(claims).toEqual(['iat', 'exp'])
    expect(textOf(panel.findAll('.tj-cn')[1])).toMatch(/^in 1 hour · /)
    const parts = panel.findAll('pre.tj-json').map((part) => part.textContent)
    expect(parts).toEqual(['{\n  "alg": "HS256"\n}', JSON.stringify(payload, null, 2)])
    expect(TOOL_OUTPUT_OFFER.value?.read()).toBe(JSON.stringify(payload, null, 2))
    expect(TOOL_OUTPUT_OFFER.value?.language()).toBe('json')
  })

  it('marks an expired token and one not valid yet', async () => {
    const panel = mountPart(ToolJwt, { copyText })
    await paste(panel, tokenOf({ alg: 'none' }, { exp: NOW_SECONDS - 1, nbf: NOW_SECONDS + 60 }))
    expect(pills(panel)).toEqual(['Expired', 'Not yet valid'])
    expect(panel.findAll('.tj-pill.bad')).toHaveLength(2)
  })

  it('reads no expiry from a payload that is no object, and lists no claims', async () => {
    const panel = mountPart(ToolJwt, { copyText })
    await paste(panel, tokenOf({}, null))
    expect(pills(panel)).toEqual([])
    expect(panel.root.querySelector('.tj-claims')).toBeNull()
    await paste(panel, tokenOf({}, 5))
    expect(pills(panel)).toEqual([])
    await paste(panel, tokenOf({}, { exp: 'never' }))
    expect(pills(panel)).toEqual([])
  })

  it('copies the header or the payload, ticking the one copied', async () => {
    const panel = mountPart(ToolJwt, { copyText })
    await paste(panel, tokenOf({ alg: 'HS256' }, { sub: 'ana' }))
    await press(panel, 'Copy header')
    expect(clipboard.copied).toEqual(['{\n  "alg": "HS256"\n}'])
    expect(isTicked(buttonNamed(panel, 'Copy header'))).toBe(true)
    expect(isTicked(buttonNamed(panel, 'Copy payload'))).toBe(false)
    await press(panel, 'Copy payload')
    expect(clipboard.copied[1]).toBe('{\n  "sub": "ana"\n}')
    expect(isTicked(buttonNamed(panel, 'Copy payload'))).toBe(true)
  })
})
