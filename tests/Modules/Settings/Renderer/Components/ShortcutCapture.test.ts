import { describe, expect, it } from 'vitest'
import ShortcutCapture from '../../../../../src/Modules/Settings/Renderer/Components/ShortcutCapture.vue'
import type { ShortcutDesk } from '../../../../../src/Modules/Settings/Renderer/ShortcutDesk'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'
import { settingsStoreOver } from './settingsStoreOver'

const DEFAULT = 'CommandOrControl+Shift+Space'

interface Main {
  readonly desk: ShortcutDesk
  readonly registered: string[]
  readonly silences: boolean[]
}

function mainAnswering(answer: { ok: boolean; error?: string }): Main {
  const registered: string[] = []
  const silences: boolean[] = []
  const desk: ShortcutDesk = {
    isMac: false,
    defaultShortcut: DEFAULT,
    register: async (accelerator) => {
      registered.push(accelerator)
      return Promise.resolve(answer)
    },
    silence: (isCapturing): void => {
      silences.push(isCapturing)
    }
  }
  return { desk, registered, silences }
}

type Capture = Mounted<PropsOf<typeof ShortcutCapture>>

const press = (capture: Capture, init: KeyboardEventInit): void => {
  capture.find('.capture-field').dispatchEvent(new KeyboardEvent('keydown', init))
}

const HOW = 'Click the field, then press the keys.'

const message = (capture: Capture): string => capture.find('.capture-note').textContent.trim()

describe('ShortcutCapture', () => {
  it('shows the binding in force, and no reset while it is the default', () => {
    const { store } = settingsStoreOver()
    const capture = mountComponent(ShortcutCapture, {
      store,
      desk: mainAnswering({ ok: true }).desk
    })
    expect(capture.find('kbd').textContent).toBe('Ctrl+Shift+Space')
    expect(capture.findAll('button')).toHaveLength(1)
    expect(message(capture)).toBe(HOW)
    expect(capture.find('.capture-note').className).toBe('setting-note capture-note')
  })

  it('names the field, and reads the name with the binding', () => {
    const { store } = settingsStoreOver()
    const capture = mountComponent(ShortcutCapture, {
      store,
      desk: mainAnswering({ ok: true }).desk
    })
    const label = capture.find('.capture-label')
    expect(label.textContent.trim()).toBe('Shortcut')
    expect(capture.find('.capture-field').getAttribute('aria-labelledby')).toBe(
      `${label.id} ${capture.find('.capture-value').id}`
    )
  })

  it('takes a combination main accepts, and silences the binding only while capturing', async () => {
    const { store } = settingsStoreOver()
    const main = mainAnswering({ ok: true })
    const capture = mountComponent(ShortcutCapture, { store, desk: main.desk })
    capture.find('.capture-field').click()
    await capture.settle()
    expect(capture.find('.prompt').textContent).toContain('Esc to cancel')
    expect(capture.find('.capture-field').classList.contains('capturing')).toBe(true)
    press(capture, { code: 'KeyK', ctrlKey: true, altKey: true })
    await capture.settle()
    expect(main.registered).toEqual(['CommandOrControl+Alt+K'])
    expect(main.silences).toEqual([true, false])
    expect(store.quickLookShortcut).toBe('CommandOrControl+Alt+K')
    expect(capture.find('kbd').textContent).toBe('Ctrl+Alt+K')
    expect(message(capture)).toBe('Shortcut updated.')
    expect(capture.find('.capture-note').classList.contains('ok')).toBe(true)
  })

  it('asks for a modifier where a bare key is pressed, and gives up on Escape', async () => {
    const { store } = settingsStoreOver()
    const main = mainAnswering({ ok: true })
    const capture = mountComponent(ShortcutCapture, { store, desk: main.desk })
    press(capture, { code: 'KeyK' })
    expect(message(capture)).toBe(HOW)
    capture.find('.capture-field').click()
    press(capture, { code: 'KeyK' })
    await capture.settle()
    expect(message(capture)).toBe('Hold a modifier (Ctrl/Cmd, Alt, or Shift) and press a key.')
    press(capture, { code: 'Escape', key: 'Escape' })
    await capture.settle()
    expect(capture.findAll('.prompt')).toHaveLength(0)
    expect(main.registered).toEqual([])
    expect(capture.emissions('capturing')).toEqual([[true], [false]])
  })

  it('stops capturing when the field loses focus', async () => {
    const { store } = settingsStoreOver()
    const main = mainAnswering({ ok: true })
    const capture = mountComponent(ShortcutCapture, { store, desk: main.desk })
    capture.find('.capture-field').click()
    capture.find('.capture-field').dispatchEvent(new FocusEvent('blur'))
    await capture.settle()
    expect(main.silences).toEqual([true, false])
    expect(capture.findAll('.prompt')).toHaveLength(0)
  })

  it('says why main refused a combination, and keeps the binding', async () => {
    const { store } = settingsStoreOver()
    const capture = mountComponent(ShortcutCapture, {
      store,
      desk: mainAnswering({ ok: false, error: 'unavailable' }).desk
    })
    capture.find('.capture-field').click()
    press(capture, { code: 'KeyK', ctrlKey: true })
    await capture.settle()
    expect(message(capture)).toBe(
      'That combination is already in use by another app — try another.'
    )
    expect(capture.find('.capture-note').classList.contains('error')).toBe(true)
    expect(store.quickLookShortcut).toBe(DEFAULT)
  })

  it('names a refusal main gave no reason for as unusable', async () => {
    const { store } = settingsStoreOver()
    const capture = mountComponent(ShortcutCapture, {
      store,
      desk: mainAnswering({ ok: false }).desk
    })
    capture.find('.capture-field').click()
    press(capture, { code: 'KeyK', ctrlKey: true })
    await capture.settle()
    expect(message(capture)).toBe('That shortcut can’t be used — try another.')
  })

  it('puts a changed binding back to the default', async () => {
    const { store } = settingsStoreOver({ quickLookShortcut: 'CommandOrControl+Alt+K' })
    const main = mainAnswering({ ok: true })
    const capture = mountComponent(ShortcutCapture, { store, desk: main.desk })
    capture.find('button.btn').click()
    await capture.settle()
    expect(main.registered).toEqual([DEFAULT])
    expect(store.quickLookShortcut).toBe(DEFAULT)
    expect(capture.findAll('button.btn')).toHaveLength(0)
  })

  it('lets go of the silence when it is taken down mid-capture', () => {
    const { store } = settingsStoreOver()
    const main = mainAnswering({ ok: true })
    const capture = mountComponent(ShortcutCapture, { store, desk: main.desk })
    capture.find('.capture-field').click()
    capture.unmount()
    expect(main.silences).toEqual([true, false])
  })
})
