import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  closeLender,
  loadLender,
  newHome,
  openWindow,
  putSnippets,
  putStore,
  world
} from './lenderSubject'

afterEach(closeLender)

const SECRET = { id: 's1', name: 'token', secret: true }
const PLAIN = { id: 's2', name: 'notes' }

describe('what the Runner is lent: the library', () => {
  it('finds no secret where there is no library', async () => {
    const lender = await loadLender()
    expect(lender.isSecretSnippet('s1')).toBe(false)
  })

  it('finds no secret in a snippet that is not one, or under another id', async () => {
    const lender = await loadLender()
    putSnippets([SECRET, PLAIN])
    expect(lender.isSecretSnippet('s2')).toBe(false)
    expect(lender.isSecretSnippet('s9')).toBe(false)
    expect(lender.isSecretSnippet(undefined)).toBe(false)
  })

  it('reads the snippet store, not the saved diffs', async () => {
    const lender = await loadLender()
    putStore('vault', [SECRET])
    expect(lender.isSecretSnippet('s1')).toBe(false)
  })

  it('knows a secret snippet by its id', async () => {
    const lender = await loadLender()
    putSnippets([PLAIN, SECRET])
    expect(lender.isSecretSnippet('s1')).toBe(true)
  })
})

describe('what the Runner is lent: the profile and the machine', () => {
  it('keeps the runners file in the profile folder', async () => {
    const lender = await loadLender()
    expect(lender.settingsFile()).toBe(join('/profiles/jane', 'runners.json'))
  })

  it('reads the home folder as the OS has it', async () => {
    const home = newHome()
    const lender = await loadLender()
    expect(lender.homedir()).toBe(home)
  })
})

describe('what the Runner is lent: the asking window', () => {
  it('names the page that asked', async () => {
    const lender = await loadLender()
    const page = { id: 7 }
    expect(lender.senderOf({ sender: page })).toBe(page)
  })

  it('asks over the window whose page asked, and hands back the answer', async () => {
    const lender = await loadLender()
    openWindow('other')
    const asking = openWindow('asking')
    const options = { message: 'Run?' }
    await expect(lender.showMessageBox({ sender: asking.webContents }, options)).resolves.toEqual({
      response: 1
    })
    await lender.showOpenDialog({ sender: asking.webContents }, { title: 'Program' })
    expect(world.asked).toEqual([
      { dialog: 'message', parent: asking, options },
      { dialog: 'open', parent: asking, options: { title: 'Program' } }
    ])
  })

  it('asks over no window when the page has none', async () => {
    const lender = await loadLender()
    await lender.showMessageBox({ sender: { page: 'gone' } }, {})
    await lender.showOpenDialog({ sender: { page: 'gone' } }, {})
    expect(world.asked.map((asked) => asked.parent)).toEqual([null, null])
  })
})
