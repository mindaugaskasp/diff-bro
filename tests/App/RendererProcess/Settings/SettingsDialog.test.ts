import { afterEach, describe, expect, it, vi } from 'vitest'
import { useOnboardingStore } from '../../../../src/App/RendererProcess/Onboarding/useOnboardingStore'
import SettingsDialog from '../../../../src/App/RendererProcess/Settings/SettingsDialog.vue'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Mounted = ReturnType<typeof mountComponent>

const platform = vi.hoisted(() => ({ isWindows: false }))

vi.mock('../../../../src/Shared/Ui/Keyboard/isWindows', () => ({
  get isWindows(): boolean {
    return platform.isWindows
  }
}))

// Every pane asks main for its own state; the dialog's wiring is what is
// under test here, so each question gets the same empty answer.
const quietApi = new Proxy<Partial<Window['api']>>(
  {},
  { get: (): unknown => (): Promise<unknown> => Promise.resolve({ ok: true, value: null }) }
)

const PANES: readonly (readonly [string, string])[] = [
  ['appearance', '.settings-appearance'],
  ['behaviour', '.settings-behaviour'],
  ['tours', '.tours-settings'],
  ['languages', '.languages'],
  ['claude', '.claude-settings'],
  ['network', '.network-settings'],
  ['email', '.email-settings']
]

const HEADED: readonly (readonly [string, string])[] = [
  ['shortcuts', 'Quick look-up'],
  ['cli', 'Terminal command'],
  ['storage', 'Data folder'],
  ['logs', 'Logs'],
  ['limits', 'Limits']
]

async function mountOn(page: string): Promise<Mounted> {
  const mounted = mountComponent(SettingsDialog, {}, { api: quietApi })
  const shell = useUiStore()
  shell.showSettingsDialog = true
  shell.settingsTab = page
  await mounted.settle()
  return mounted
}

function buttonNamed(name: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === name
  )
  if (!found) throw new Error(`no button named ${name}`)
  return found
}

const firstHeading = (mounted: Mounted): string | null =>
  mounted.find('.settings-pane h4').textContent

async function keepSessionOff(mounted: Mounted): Promise<void> {
  const keep = mounted
    .findAll('.settings-pane .setting-toggle')
    .find((toggle) => toggle.textContent.includes('Reopen the comparisons'))
    ?.querySelector('input')
  if (!keep) throw new Error('no keep-session toggle')
  keep.checked = false
  keep.dispatchEvent(new Event('change'))
  await mounted.settle()
}

afterEach(() => {
  platform.isWindows = false
})

describe('SettingsDialog', () => {
  it.each(PANES)('shows the %s pane', async (page, pane) => {
    const mounted = await mountOn(page)
    expect(mounted.findAll(`.settings-pane > ${pane}`)).toHaveLength(1)
  })

  it.each(HEADED)('shows the %s pane', async (page, heading) => {
    const mounted = await mountOn(page)
    expect(firstHeading(mounted)).toBe(heading)
  })

  it('starts Quick look-up compact until the switch on the shortcuts pane is turned off', async () => {
    const mounted = await mountOn('shortcuts')
    const toggle = mounted
      .findAll('.settings-pane .setting-toggle')
      .find((row) => row.textContent.includes('Start compact'))
    const box = toggle?.querySelector('input')
    if (!box) throw new Error('no Start compact switch')
    expect(box.checked).toBe(true)
    box.checked = false
    box.dispatchEvent(new Event('change'))
    await mounted.settle()
    expect(useSettingsStore().quickLookCompact).toBe(false)
  })

  it('says what Quick look-up is in one line, and what compact means under its switch', async () => {
    const mounted = await mountOn('shortcuts')
    expect(mounted.find('.settings-pane .dialog-note').textContent.trim()).toBe(
      'A floating search for any snippet or saved diff. It works while Diff Bro is minimised.'
    )
    expect(mounted.find('.settings-pane .setting-toggle + .setting-note').textContent.trim()).toBe(
      'Opens as the search field alone. ↓ shows the list.'
    )
  })

  it('moves to a page of another group from its own navigation', async () => {
    const mounted = await mountOn('appearance')
    buttonNamed('Email').click()
    await mounted.settle()
    expect(mounted.findAll('.settings-pane > .email-settings')).toHaveLength(1)
  })

  it('zooms the comparison from the appearance pane', async () => {
    const mounted = await mountOn('appearance')
    mounted.find('[aria-label="Zoom in"]').click()
    await mounted.settle()
    expect(useUiStore().diffZoom).toBeGreaterThan(1)
    expect(mounted.find('.zoom-level').textContent).toBe('110%')
  })

  it('closes untouched, and starts a tour only once it has closed', async () => {
    const mounted = await mountOn('tours')
    mounted.find('[data-tour-row="core"] button').click()
    await mounted.settle()
    expect(useUiStore().showSettingsDialog).toBe(false)
    expect(useOnboardingStore().running?.id).toBe('core')
  })

  it('says Close with nothing to drop, Cancel over a change, and Close again once saved', async () => {
    const mounted = await mountOn('behaviour')
    expect(buttonNamed('Save').disabled).toBe(true)
    expect(buttonNamed('Close').classList.contains('btn-ghost')).toBe(true)
    await keepSessionOff(mounted)
    expect(useSettingsStore().restoreSession).toBe(false)
    expect(buttonNamed('Cancel').classList.contains('btn-ghost')).toBe(true)
    buttonNamed('Save').click()
    await mounted.settle()
    expect(buttonNamed('Save').disabled).toBe(true)
    buttonNamed('Close').click()
    expect(useUiStore().showSettingsDialog).toBe(false)
  })

  it.each([
    [
      'Cancel',
      (): void => {
        buttonNamed('Cancel').click()
      }
    ],
    [
      'the X',
      (mounted: Mounted): void => {
        mounted.find('.dialog-close').click()
      }
    ],
    ['Escape', (): boolean => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))]
  ])('drops an unsaved change on %s without asking, and closes', async (_way, leave) => {
    const mounted = await mountOn('behaviour')
    await keepSessionOff(mounted)
    leave(mounted)
    await mounted.settle()
    expect(useUiStore().showSettingsDialog).toBe(false)
    expect(useSettingsStore().restoreSession).toBe(true)
    expect(document.body.querySelectorAll('[role="dialog"]')).toHaveLength(1)
  })

  it('drops an unsaved change as a tour starts from it', async () => {
    const mounted = await mountOn('behaviour')
    await keepSessionOff(mounted)
    buttonNamed('Tours').click()
    await mounted.settle()
    mounted.find('[data-tour-row="core"] button').click()
    await mounted.settle()
    expect(useSettingsStore().restoreSession).toBe(true)
    expect(useOnboardingStore().running?.id).toBe('core')
  })

  it('leaves Escape to a shortcut being captured, and closes on the next one', async () => {
    const mounted = await mountOn('shortcuts')
    const field = mounted.find('.capture-field')
    field.click()
    await mounted.settle()
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await mounted.settle()
    expect(useUiStore().showSettingsDialog).toBe(true)
    expect(field.classList.contains('capturing')).toBe(false)
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(useUiStore().showSettingsDialog).toBe(false)
  })

  it('offers the desktop pane on Windows', async () => {
    platform.isWindows = true
    const mounted = await mountOn('desktop')
    expect(firstHeading(mounted)).toBe('Desktop')
    expect(mounted.find('.settings-nav .nav-item.active').textContent.trim()).toBe('Desktop')
  })
})
