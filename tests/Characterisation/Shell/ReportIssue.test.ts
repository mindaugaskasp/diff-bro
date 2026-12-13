import { describe, expect, it } from 'vitest'
import { HOME, type IssueRoutes, openIssueRoutes } from './glueSubject'

const ENDPOINT = 'https://github.com/mindaugaskasp/diff-bro/issues/new'
const CANCEL = 0
const OPEN = 1

async function routesPressing(pressed: number): Promise<IssueRoutes> {
  const routes = await openIssueRoutes()
  routes.stage.pressed = pressed
  return routes
}

function openedUrl(routes: IssueRoutes): URL {
  const [opened, ...more] = routes.stage.opened
  if (opened === undefined || more.length > 0) throw new Error('not exactly one URL was opened')
  return new URL(opened)
}

const parameterNames = (url: URL): string[] => [...url.searchParams.keys()]

describe('Report an Issue from a page', () => {
  it('confirms first, then opens the fixed issue form', async () => {
    const routes = await routesPressing(OPEN)
    await routes.reportFromPage({ title: 'boom' })
    const url = openedUrl(routes)
    expect(routes.stage.events).toEqual(['confirm', `open ${url.href}`])
    expect(url.href.startsWith(`${ENDPOINT}?`)).toBe(true)
    expect(`${url.origin}${url.pathname}`).toBe(ENDPOINT)
    expect(url.searchParams.get('title')).toBe('boom')
  })

  it('opens nothing when the person cancels', async () => {
    const routes = await routesPressing(CANCEL)
    await routes.reportFromPage({ title: 'boom' })
    expect(routes.stage.confirmations).toHaveLength(1)
    expect(routes.stage.opened).toEqual([])
  })

  it('attaches the confirmation to the asking window, with Cancel first', async () => {
    const routes = await routesPressing(CANCEL)
    await routes.reportFromPage({ title: 'boom' })
    const [confirmation] = routes.stage.confirmations
    expect(confirmation?.parent).toBe(routes.askingWindow)
    expect(confirmation?.options).toMatchObject({
      type: 'question',
      buttons: ['common.cancel', 'reportIssue.openInBrowser'],
      defaultId: 1,
      cancelId: 0,
      title: 'reportIssue.title',
      message: 'reportIssue.message'
    })
  })

  it('shows where the text goes and the title it carries before anything leaves', async () => {
    const routes = await routesPressing(CANCEL)
    await routes.reportFromPage({ title: 'boom' })
    const detail = routes.stage.confirmations[0]?.options.detail
    expect(detail).toEqual(expect.stringContaining(ENDPOINT))
    expect(detail).toEqual(expect.stringContaining('boom'))
  })
})

describe('what a page sends reaches only the title', () => {
  it('ignores every field but the title', async () => {
    const routes = await routesPressing(OPEN)
    await routes.reportFromPage({
      title: 'boom',
      url: 'https://evil.example/steal',
      body: 'evil body',
      labels: 'evil-label'
    })
    const url = openedUrl(routes)
    expect(`${url.origin}${url.pathname}`).toBe(ENDPOINT)
    expect(parameterNames(url)).toEqual(['title', 'body'])
    expect(url.href).not.toContain('evil')
  })

  it('cannot add a parameter or a fragment through the title', async () => {
    const routes = await routesPressing(OPEN)
    await routes.reportFromPage({ title: 'boom&labels=bug&assignees=me#frag' })
    const url = openedUrl(routes)
    expect(parameterNames(url)).toEqual(['title', 'body'])
    expect(url.hash).toBe('')
    expect(url.searchParams.get('title')).toBe('boom&labels=bug&assignees=me#frag')
  })

  it('is anonymised: the home folder never leaves, in the URL or the confirmation', async () => {
    const routes = await routesPressing(OPEN)
    await routes.reportFromPage({ title: `cannot open ${HOME}/project/build` })
    expect(openedUrl(routes).href).not.toContain(encodeURIComponent(HOME))
    expect(openedUrl(routes).searchParams.get('title')).not.toContain(HOME)
    expect(routes.stage.confirmations[0]?.options.detail).not.toEqual(expect.stringContaining(HOME))
  })

  it('carries no title when the page sends no object, or a URL in its place', async () => {
    for (const payload of [undefined, null, 'https://evil.example/', 42, { title: 7 }]) {
      const routes = await routesPressing(OPEN)
      await routes.reportFromPage(payload)
      const url = openedUrl(routes)
      expect(`${url.origin}${url.pathname}`).toBe(ENDPOINT)
      expect(parameterNames(url)).toEqual(['body'])
      expect(url.href).not.toContain('evil')
    }
  })
})

describe('Help ▸ Report an Issue', () => {
  it('confirms first, then opens the issue form with no title', async () => {
    const routes = await routesPressing(OPEN)
    await routes.reportFromMenu(routes.askingWindow)
    const url = openedUrl(routes)
    expect(routes.stage.events).toEqual(['confirm', `open ${url.href}`])
    expect(`${url.origin}${url.pathname}`).toBe(ENDPOINT)
    expect(parameterNames(url)).toEqual(['body'])
    expect(routes.stage.confirmations[0]?.parent).toBe(routes.askingWindow)
  })

  it('attaches the confirmation to the focused window when clicked from none', async () => {
    const routes = await routesPressing(CANCEL)
    await routes.reportFromMenu()
    expect(routes.stage.confirmations[0]?.parent).toBe(routes.focusedWindow)
    expect(routes.stage.opened).toEqual([])
  })
})
