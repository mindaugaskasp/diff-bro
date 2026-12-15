import { statSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { closeLender, loadLender, newFolder, newHome, openWindow, world } from './lenderSubject'

afterEach(closeLender)

const onChange = (): void => undefined

describe('what the Claude module is lent: the vault key', () => {
  it('answers no key while the vault cannot give one', async () => {
    const lender = await loadLender()
    await expect(lender.vaultKey()).resolves.toBeNull()
  })

  it('answers the vault key', async () => {
    const lender = await loadLender()
    world.key = Uint8Array.of(1, 2, 3)
    await expect(lender.vaultKey()).resolves.toEqual(Uint8Array.of(1, 2, 3))
  })
})

describe('what the Claude module is lent: the asking window', () => {
  it('asks over the window whose page asked', async () => {
    const lender = await loadLender()
    openWindow('other')
    const asking = openWindow('asking')
    const options = { message: 'Connect?' }
    await expect(lender.showMessageBox({ sender: asking.webContents }, options)).resolves.toEqual({
      response: 0
    })
    expect(world.asked).toEqual([{ parent: asking, options }])
  })

  it('asks over no window, not a missing one, when the page has none', async () => {
    const lender = await loadLender()
    await lender.showMessageBox({ sender: {} }, {})
    expect(world.asked).toHaveLength(1)
    expect(world.asked[0]?.parent).toBeUndefined()
  })

  it('tells every window the inbox changed', async () => {
    const lender = await loadLender()
    const first = openWindow('first')
    const second = openWindow('second')
    lender.announceInbox()
    expect([first.webContents.sent, second.webContents.sent]).toEqual([
      ['inbox:changed'],
      ['inbox:changed']
    ])
  })
})

describe('what the Claude module is lent: the inbox folder', () => {
  it('makes the folder, parents and all, readable by the user alone, then watches it', async () => {
    const lender = await loadLender()
    const directory = join(newFolder(), 'deep', 'claude-inbox')
    lender.watchFolder(directory, onChange)
    const { mode } = statSync(directory)
    if (process.platform !== 'win32') expect(mode & 0o777).toBe(0o700)
    expect(world.watched).toEqual([{ directory, listener: onChange }])
  })

  it('watches a folder that is already there', async () => {
    const lender = await loadLender()
    const directory = newFolder()
    lender.watchFolder(directory, () => undefined)
    expect(world.watched).toHaveLength(1)
  })
})

describe('what the Claude module is lent: the app and the machine', () => {
  it('keeps the profile in userData', async () => {
    const lender = await loadLender()
    expect(lender.profile()).toBe('/profiles/jane')
  })

  it('launches the packaged app by its executable alone', async () => {
    const lender = await loadLender()
    expect(lender.launch()).toEqual({ exePath: process.execPath, appPath: null })
  })

  it('launches a dev run with its app folder', async () => {
    const lender = await loadLender()
    world.isPackaged = false
    expect(lender.launch()).toEqual({ exePath: process.execPath, appPath: '/repo' })
  })

  it('reads the home folder, the platform and the variables as the OS has them', async () => {
    const home = newHome()
    const lender = await loadLender()
    expect(lender.homedir()).toBe(home)
    expect(lender.platform).toBe(process.platform)
    expect(lender.environment()).toBe(process.env)
  })

  it('runs a program and answers what it wrote', async () => {
    const lender = await loadLender()
    await expect(
      lender.runProgram(process.execPath, ['-e', 'process.stdout.write("ran")'], {})
    ).resolves.toMatchObject({ stdout: 'ran' })
  })

  it('answers a program that fails with its failure', async () => {
    const lender = await loadLender()
    await expect(
      lender.runProgram(process.execPath, ['-e', 'process.exit(3)'], {})
    ).rejects.toThrow()
  })
})
