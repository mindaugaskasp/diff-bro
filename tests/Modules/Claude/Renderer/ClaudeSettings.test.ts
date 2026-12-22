import { beforeEach, describe, expect, it } from 'vitest'
import ClaudeSettings from '../../../../src/Modules/Claude/Renderer/ClaudeSettings.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ALL_OFF, type ClaudeWorld, openClaudeWorld } from './claudeWorld'

type Settings = ReturnType<typeof mountComponent<typeof ClaudeSettings>>

let app: ClaudeWorld

beforeEach(() => {
  app = openClaudeWorld()
})

const age = (when: number): string => String(when)
const copyText = (): Promise<{ ok: boolean }> => Promise.resolve({ ok: true })

function settingsMounted(): Settings {
  const props = { store: app.store, age, copyText }
  return mountComponent(ClaudeSettings, props, { pinia: app.pinia })
}

async function settingsShown(): Promise<Settings> {
  const mounted = settingsMounted()
  await mounted.settle()
  return mounted
}

const master = (mounted: Settings): HTMLInputElement =>
  mounted.find('.setting-toggle input', HTMLInputElement)

async function flip(mounted: Settings, toggle: HTMLInputElement): Promise<void> {
  toggle.click()
  await mounted.settle()
}

const scopeToggles = (mounted: Settings): HTMLInputElement[] =>
  mounted
    .findAll('.setting-toggle input')
    .slice(1)
    .filter((toggle) => toggle instanceof HTMLInputElement)

describe('ClaudeSettings', () => {
  it('holds the switch until main has said how the connection stands', async () => {
    const mounted = settingsMounted()
    expect(master(mounted).disabled).toBe(true)
    await mounted.settle()
    expect(master(mounted).disabled).toBe(false)
    expect(master(mounted).checked).toBe(false)
    expect(mounted.find('.setting-toggle').textContent.trim()).toBe(
      'Let Claude apps on this computer use Diff Bro'
    )
    expect(mounted.find('.setting-toggle + .setting-note').textContent.trim()).toBe(
      'Once on, you choose which snippets and saved diffs Claude can read. Your Claude app sends what it reads to Anthropic.'
    )
    expect(mounted.findAll('.claude-warning')).toEqual([])
    expect(mounted.findAll('.claude-error')).toEqual([])
  })

  it('warns before turning on, and asks main nothing when cancelled', async () => {
    const mounted = await settingsShown()
    await flip(mounted, master(mounted))
    expect(master(mounted).checked).toBe(true)
    expect(mounted.find('#claude-warning-title').textContent.trim()).toBe('Before you turn this on')
    expect(mounted.find('.claude-warning li').textContent.trim()).toBe(
      'Claude can read the snippets and saved diffs you allow below. Your Claude app sends what it reads to Anthropic.'
    )
    expect(mounted.find('.setting-toggle + .setting-note').textContent.trim()).toBe(
      'Once on, you choose which snippets and saved diffs Claude can read. Your Claude app sends what it reads to Anthropic.'
    )
    mounted.find('.claude-warning .btn-ghost').click()
    await mounted.settle()
    expect(mounted.findAll('.claude-warning')).toEqual([])
    expect(app.main.asked).toEqual([])
  })

  it('turns on once confirmed, then offers each scope', async () => {
    const mounted = await settingsShown()
    await flip(mounted, master(mounted))
    mounted.find('.claude-warning .btn-primary').click()
    await mounted.settle()
    expect(app.main.asked).toEqual(['set true'])
    expect(mounted.findAll('h4').map((heading) => heading.textContent)).toContain(
      'What Claude may do'
    )
    expect(mounted.find('.setting-toggle + .setting-note').textContent.trim()).toBe(
      'Claude can read the snippets and saved diffs you allow below. Your Claude app sends what it reads to Anthropic.'
    )
    expect(scopeToggles(mounted).map((toggle) => toggle.checked)).toEqual([
      false,
      false,
      false,
      false,
      false
    ])
  })

  it('sets the scope that was ticked', async () => {
    app.main.connection = { ...app.main.connection, isEnabled: true }
    const mounted = await settingsShown()
    const [snippets] = scopeToggles(mounted)
    if (!snippets) throw new Error('every scope has a toggle')
    await flip(mounted, snippets)
    expect(app.main.connection.scopes).toEqual({ ...ALL_OFF, snippets: true })
    expect(scopeToggles(mounted)[0]?.checked).toBe(true)
  })

  it('turns off at once, without a warning', async () => {
    app.main.connection = { ...app.main.connection, isEnabled: true }
    const mounted = await settingsShown()
    await flip(mounted, master(mounted))
    expect(app.main.asked).toEqual(['set false'])
    expect(mounted.findAll('.claude-warning')).toEqual([])
    expect(scopeToggles(mounted)).toEqual([])
  })

  it('says when the key could not be read', async () => {
    app.main.connection = { ...app.main.connection, hasKeyError: true }
    const mounted = await settingsShown()
    expect(mounted.find('.claude-error').textContent.trim()).toBe(
      'The encryption key couldn’t be read, so the connection stays off.'
    )
  })

  it('says so when main refuses to change the connection', async () => {
    app.main.saveRefusal = 'vault-key-unavailable'
    const mounted = await settingsShown()
    await flip(mounted, master(mounted))
    mounted.find('.claude-warning .btn-primary').click()
    await mounted.settle()
    expect(mounted.findAll('.claude-error')).toHaveLength(1)
  })
})
