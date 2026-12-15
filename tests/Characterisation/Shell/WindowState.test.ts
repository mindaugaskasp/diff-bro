import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { displayAt } from './fakeElectron'
import { emit } from './fakeWindow'
import {
  type Shell,
  closeShell,
  elapse,
  launchShell,
  textAt,
  settle,
  putProfileFile
} from './shellSubject'

afterEach(closeShell)

const STATE_FILE = 'window-state.json'

interface Placed {
  readonly x: unknown
  readonly y: unknown
  readonly width: unknown
  readonly height: unknown
}

async function shellWithSaved(saved: string): Promise<Shell> {
  const shell = await launchShell()
  putProfileFile(shell, STATE_FILE, saved)
  return shell
}

async function placedFrom(saved: object | string): Promise<Placed> {
  const shell = await shellWithSaved(typeof saved === 'string' ? saved : JSON.stringify(saved))
  const { x, y, width, height } = shell.window.createWindow().options
  return { x, y, width, height }
}

const SIZE = { width: 1200, height: 800 }
const unplaced = { x: undefined, y: undefined, ...SIZE }
const DEFAULT = { x: undefined, y: undefined, width: 1400, height: 900 }

describe('the saved size and place', () => {
  it('are where the window opens', async () => {
    expect(await placedFrom({ x: 100, y: 50, ...SIZE })).toEqual({ x: 100, y: 50, ...SIZE })
  })

  it('keep a place up to 8 pixels above or left of a display', async () => {
    expect(await placedFrom({ x: -8, y: -8, ...SIZE })).toEqual({ x: -8, y: -8, ...SIZE })
  })

  it('drop a place further off a display, keeping the size', async () => {
    expect(await placedFrom({ x: -9, y: 0, ...SIZE })).toEqual(unplaced)
    expect(await placedFrom({ x: 0, y: -9, ...SIZE })).toEqual(unplaced)
  })

  it('keep a place on a display’s last pixel and drop one just past it', async () => {
    expect(await placedFrom({ x: 1439, y: 899, ...SIZE })).toEqual({ x: 1439, y: 899, ...SIZE })
    expect(await placedFrom({ x: 1440, y: 0, ...SIZE })).toEqual(unplaced)
    expect(await placedFrom({ x: 0, y: 900, ...SIZE })).toEqual(unplaced)
  })

  it('keep a place on any connected display', async () => {
    const shell = await shellWithSaved(JSON.stringify({ x: 1500, y: 850, ...SIZE }))
    shell.electron.screen.displays.push(displayAt({ x: 1440, y: 200, width: 1000, height: 700 }))
    expect(shell.window.createWindow().options).toMatchObject({ x: 1500, y: 850 })
    putProfileFile(shell, STATE_FILE, JSON.stringify({ x: 1500, y: 950, ...SIZE }))
    expect(shell.window.createWindow().options).toMatchObject({ x: undefined })
  })

  it('are ignored whole when any of the four is not a number', async () => {
    expect(await placedFrom({ y: 0, ...SIZE })).toEqual(DEFAULT)
    expect(await placedFrom({ x: 0, y: 0, width: '1200', height: 800 })).toEqual(DEFAULT)
    expect(await placedFrom({ x: 0, y: 0, width: 1200, height: null })).toEqual(DEFAULT)
    expect(await placedFrom({ x: 0, y: Number.POSITIVE_INFINITY, ...SIZE })).toEqual(DEFAULT)
  })

  it('are ignored when the file is not JSON', async () => {
    expect(await placedFrom('{not json')).toEqual(DEFAULT)
  })
})

describe('a window saved maximized', () => {
  it('opens maximized when it is shown', async () => {
    const shell = await shellWithSaved(JSON.stringify({ x: 0, y: 0, ...SIZE, maximized: true }))
    expect(shell.window.createWindow().calls).toContain('maximize')
  })

  it('is not maximized when it opens hidden, or when it was saved unmaximized', async () => {
    const shell = await shellWithSaved(JSON.stringify({ x: 0, y: 0, ...SIZE, maximized: true }))
    expect(shell.window.createWindow({ show: false }).calls).not.toContain('maximize')
    putProfileFile(shell, STATE_FILE, JSON.stringify({ x: 0, y: 0, ...SIZE, maximized: false }))
    expect(shell.window.createWindow().calls).not.toContain('maximize')
  })
})

const savedState = (shell: Shell): string | null => textAt(join(shell.profile, STATE_FILE))

const isSaved = (shell: Shell): (() => boolean) => {
  return (): boolean => savedState(shell)?.endsWith('}') === true
}

const PLACE = { x: 40, y: 30, width: 1300, height: 820 }

describe('saving the size and place', () => {
  it('happens half a second after the window moves', async () => {
    const shell = await launchShell()
    const made = shell.window.createWindow()
    made.setBounds(PLACE)
    emit(made, 'move')
    elapse(499)
    await settle()
    expect(savedState(shell)).toBeNull()
    elapse(1)
    await settle(isSaved(shell))
    expect(JSON.parse(savedState(shell) ?? '')).toEqual({ ...PLACE, maximized: false })
  })

  it('happens half a second after the window is resized, saying whether it is maximized', async () => {
    const shell = await launchShell()
    const made = shell.window.createWindow()
    made.setBounds(PLACE)
    made.maximize()
    emit(made, 'resize')
    elapse(500)
    await settle(isSaved(shell))
    expect(JSON.parse(savedState(shell) ?? '')).toEqual({ ...PLACE, maximized: true })
  })

  it('happens at once as the window closes', async () => {
    const shell = await launchShell()
    const made = shell.window.createWindow()
    made.setBounds(PLACE)
    emit(made, 'close')
    await settle(isSaved(shell))
    expect(JSON.parse(savedState(shell) ?? '')).toEqual({ ...PLACE, maximized: false })
  })

  it('is skipped for a window destroyed before the half second is up', async () => {
    const shell = await launchShell()
    const made = shell.window.createWindow()
    emit(made, 'move')
    made.destroy()
    elapse(500)
    await settle()
    expect(savedState(shell)).toBeNull()
  })

  it('fails quietly when the profile cannot be written', async () => {
    const shell = await launchShell()
    shell.electron.app.folders.set('userData', join(shell.profile, 'gone', 'away'))
    const made = shell.window.createWindow()
    emit(made, 'close')
    await settle()
    expect(savedState(shell)).toBeNull()
  })
})
