import { afterEach, describe, expect, it, vi } from 'vitest'
import LogSettings from '../../../../../src/Modules/Settings/Renderer/Components/LogSettings.vue'
import type { FolderPlace } from '../../../../../src/Modules/Settings/Renderer/FolderPlace'
import type { LogFolder } from '../../../../../src/Modules/Settings/Renderer/LogFolder'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'

interface LogMain {
  readonly folder: LogFolder
  readonly asked: string[]
}

function logMain(moveTo: 'moved' | 'kept'): LogMain {
  const asked: string[] = []
  const held: { place: FolderPlace } = { place: { dir: '/logs', isDefault: true } }
  const folder: LogFolder = {
    place: async () => Promise.resolve(held.place),
    choose: async () => {
      asked.push('choose')
      if (moveTo === 'moved') held.place = { dir: '/elsewhere', isDefault: false }
      return Promise.resolve(moveTo)
    },
    reset: async () => {
      asked.push('reset')
      held.place = { dir: '/logs', isDefault: true }
      return Promise.resolve()
    },
    reveal: (): void => {
      asked.push('reveal')
    },
    clear: async () => {
      asked.push('clear')
      return Promise.resolve()
    }
  }
  return { folder, asked }
}

type Shown = Mounted<PropsOf<typeof LogSettings>>

const buttonNamed = (shown: Shown, name: string): HTMLButtonElement => {
  const found = shown
    .findAll('button')
    .find((button) => button.textContent.trim() === name && button instanceof HTMLButtonElement)
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no button named ${name}`)
  return found
}

afterEach(() => {
  vi.useRealTimers()
})

describe('LogSettings', () => {
  it('says what the folder holds, over plain buttons that start with Change folder…', () => {
    const shown = mountComponent(LogSettings, { folder: logMain('kept').folder })
    expect(shown.find('.dialog-note').textContent).toBe(
      'Unexpected errors are written to this folder.'
    )
    expect(
      shown.findAll('.folder-actions button').map((button) => button.textContent.trim())
    ).toEqual(['Change folder…', 'Show in folder', 'Use default', 'Delete logs'])
    expect(shown.findAll('.btn-primary, .dialog-actions')).toEqual([])
  })

  it('shows where the logs are, and offers no default while they are there', async () => {
    const shown = mountComponent(LogSettings, { folder: logMain('kept').folder })
    await shown.settle()
    expect(shown.find('.path code').textContent).toBe('/logs')
    expect(shown.find('.badge').textContent).toBe('default')
    expect(buttonNamed(shown, 'Use default').disabled).toBe(true)
  })

  it('moves the logs to a folder picked, and back to the default', async () => {
    const main = logMain('moved')
    const shown = mountComponent(LogSettings, { folder: main.folder })
    buttonNamed(shown, 'Change folder…').click()
    await shown.settle()
    expect(shown.find('.path code').textContent).toBe('/elsewhere')
    expect(shown.findAll('.badge')).toHaveLength(0)
    buttonNamed(shown, 'Use default').click()
    await shown.settle()
    expect(shown.find('.path code').textContent).toBe('/logs')
    expect(main.asked).toEqual(['choose', 'reset'])
  })

  it('reads nothing again where the picker was closed', async () => {
    const main = logMain('kept')
    const reads = vi.spyOn(main.folder, 'place')
    const shown = mountComponent(LogSettings, { folder: main.folder })
    await shown.settle()
    buttonNamed(shown, 'Change folder…').click()
    await shown.settle()
    expect(reads).toHaveBeenCalledTimes(1)
  })

  it('reveals the folder', () => {
    const main = logMain('kept')
    const shown = mountComponent(LogSettings, { folder: main.folder })
    buttonNamed(shown, 'Show in folder').click()
    expect(main.asked).toEqual(['reveal'])
  })

  it('deletes the logs only on a second press, then says so for a moment', async () => {
    vi.useFakeTimers()
    const main = logMain('kept')
    const shown = mountComponent(LogSettings, { folder: main.folder })
    const clear = buttonNamed(shown, 'Delete logs')
    expect(clear.dataset['tip']).toBe('Delete all local log files')
    clear.click()
    await shown.settle()
    expect([clear.textContent.trim(), clear.classList.contains('armed')]).toEqual([
      'Confirm delete',
      true
    ])
    expect(clear.dataset['tip']).toBe('Click again to permanently delete every log file')
    clear.click()
    await shown.settle()
    expect(main.asked).toEqual(['clear'])
    expect(clear.textContent.trim()).toBe('Deleted')
    vi.advanceTimersByTime(1500)
    await shown.settle()
    expect(clear.textContent.trim()).toBe('Delete logs')
  })
})
