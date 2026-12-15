import { describe, expect, it } from 'vitest'
import { type LinkRoutes, openLinkRoutes } from './glueSubject'

const CLAUDE_LINK = 'https://claude.ai/chat/abc-123'
const SNIPPET_LINK = 'https://example.com/docs?page=2'
const REFUSED = { error: 'not-allowed' }

const NOT_CLAUDE = [
  'https://claude.ai.evil.com/x',
  'https://claude.ai@evil.com/',
  'http://claude.ai/',
  'https://example.com/',
  'file:///etc/passwd',
  'javascript:alert(1)',
  '',
  null,
  undefined,
  42,
  { url: CLAUDE_LINK }
]

const NOT_WEB = [
  'file:///etc/passwd',
  'javascript:alert(1)',
  'mailto:someone@example.com',
  'vscode://file/etc/passwd',
  'smb://host/share',
  'ftp://example.com/',
  'data:text/html,<p>hi</p>',
  `https://example.com/${'a'.repeat(2100)}`,
  'example.com',
  '',
  null,
  42,
  [SNIPPET_LINK]
]

type Route = (routes: LinkRoutes, url: unknown) => Promise<unknown>

const openClaude: Route = async (routes, url) => routes.openClaudeLink(url)
const openSnippet: Route = async (routes, url) => routes.openLink(url)

interface Channel {
  readonly channel: string
  readonly route: Route
  readonly allowed: string
  readonly refused: readonly unknown[]
}

const CHANNELS: readonly Channel[] = [
  { channel: 'link:openClaude', route: openClaude, allowed: CLAUDE_LINK, refused: NOT_CLAUDE },
  { channel: 'link:open', route: openSnippet, allowed: SNIPPET_LINK, refused: NOT_WEB }
]

describe.each(CHANNELS)('$channel', ({ route, allowed, refused }) => {
  it('refuses a URL its policy rejects, with no confirmation and nothing opened', async () => {
    const routes = await openLinkRoutes()
    for (const url of refused) expect(await route(routes, url)).toEqual(REFUSED)
    expect(routes.stage.confirmations).toEqual([])
    expect(routes.stage.opened).toEqual([])
  })

  it('confirms an allowed URL first, then hands exactly it to the OS', async () => {
    const routes = await openLinkRoutes()
    routes.stage.pressed = 0
    expect(await route(routes, allowed)).toEqual({ ok: true })
    expect(routes.stage.events).toEqual(['confirm', `open ${allowed}`])
  })

  it('opens nothing when the person cancels', async () => {
    const routes = await openLinkRoutes()
    for (const pressed of [1, 2]) {
      routes.stage.pressed = pressed
      expect(await route(routes, allowed)).toEqual({ canceled: true })
    }
    expect(routes.stage.confirmations).toHaveLength(2)
    expect(routes.stage.opened).toEqual([])
  })

  it('attaches the confirmation to the asking window, opening on the first button', async () => {
    const routes = await openLinkRoutes()
    routes.stage.pressed = 1
    await route(routes, allowed)
    const [confirmation] = routes.stage.confirmations
    expect(confirmation?.parent).toBe(routes.askingWindow)
    expect(confirmation?.options).toMatchObject({
      type: 'question',
      buttons: ['dialog.openInBrowser', 'common.cancel'],
      defaultId: 0,
      cancelId: 1
    })
  })
})

describe('what the confirmation shows', () => {
  it('names a claude.ai link in full', async () => {
    const routes = await openLinkRoutes()
    routes.stage.pressed = 1
    await routes.openClaudeLink(CLAUDE_LINK)
    expect(routes.stage.confirmations[0]?.options).toMatchObject({
      message: 'dialog.openClaudeLink',
      detail: CLAUDE_LINK
    })
  })

  it('names a snippet’s link in full', async () => {
    const routes = await openLinkRoutes()
    routes.stage.pressed = 1
    await routes.openLink(SNIPPET_LINK)
    const options = routes.stage.confirmations[0]?.options
    expect(options).toMatchObject({ message: 'dialog.openLink' })
    expect(options?.detail).toEqual(expect.stringContaining(SNIPPET_LINK))
  })
})
