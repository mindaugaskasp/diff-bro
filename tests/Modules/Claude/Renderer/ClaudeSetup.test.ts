import { beforeEach, describe, expect, it } from 'vitest'
import ClaudeSetup from '../../../../src/Modules/Claude/Renderer/ClaudeSetup.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type ClaudeWorld, SETUP, openClaudeWorld } from './claudeWorld'

type Setup = ReturnType<typeof mountComponent<typeof ClaudeSetup>>

let app: ClaudeWorld
let copied: string[] = []

beforeEach(() => {
  app = openClaudeWorld()
  copied = []
})

const copyText = (text: string): Promise<{ ok: boolean }> => {
  copied.push(text)
  return Promise.resolve({ ok: true })
}

async function setupShown(): Promise<Setup> {
  const props = { store: app.store, setup: SETUP, copyText }
  const mounted = mountComponent(ClaudeSetup, props, { pinia: app.pinia })
  await mounted.settle()
  return mounted
}

const appNames = (mounted: Setup): string[] =>
  mounted.findAll('.app-name').map((name) => name.textContent)

const outcomes = (mounted: Setup): string[] =>
  mounted.findAll('.app-result').map((outcome) => outcome.textContent)

const copyLabels = (mounted: Setup): string[] =>
  mounted.findAll('.setup-block button').map((button) => button.textContent.trim())

describe('ClaudeSetup', () => {
  it('shows no apps before main has said which there are', () => {
    const mounted = mountComponent(
      ClaudeSetup,
      { store: app.store, setup: SETUP, copyText },
      { pinia: app.pinia }
    )
    expect(mounted.findAll('.app-rows')).toEqual([])
    expect(mounted.find('.setup-block code').textContent).toBe(SETUP.cli)
  })

  it('lists Claude Code alone where Claude Desktop does not ship', async () => {
    expect(appNames(await setupShown())).toEqual(['Claude Code'])
  })

  it('lists Claude Desktop where it ships, and connects the one asked', async () => {
    app.main.apps = {
      code: { isAvailable: true, status: 'absent' },
      desktop: { isAvailable: true, status: 'absent' }
    }
    const mounted = await setupShown()
    expect(appNames(mounted)).toEqual(['Claude Code', 'Claude Desktop'])
    mounted.findAll('.app-row button')[1]?.click()
    mounted.findAll('.app-row button')[0]?.click()
    await mounted.settle()
    expect(app.main.asked).toEqual(['connect desktop', 'connect code'])
  })

  it('holds the row of the app being connected', async () => {
    app.main.apps = {
      code: { isAvailable: true, status: 'absent' },
      desktop: { isAvailable: true, status: 'absent' }
    }
    const mounted = await setupShown()
    app.store.connectingTarget = 'desktop'
    await mounted.settle()
    const held = mounted.findAll('.app-row button').map((button) => button.hasAttribute('disabled'))
    expect(held).toEqual([false, true])
  })

  it.each([
    ['code', 'ok', 'Connected. New Claude Code sessions have the diffbro tools.'],
    ['code', 'cli-failed', "Claude Code couldn't add it. Run the command below instead."],
    ['code', 'not-installed', 'Not found on this computer'],
    ['desktop', 'ok', 'Connected. Restart Claude Desktop to load it.'],
    [
      'desktop',
      'unreadable-config',
      "Claude Desktop's settings file couldn't be read, so it was left as it was."
    ]
  ] as const)('tells %s how connecting went: %s', async (target, outcome, said) => {
    app.main.apps = {
      code: { isAvailable: true, status: 'absent' },
      desktop: { isAvailable: true, status: 'absent' }
    }
    const mounted = await setupShown()
    app.store.connectOutcome = { target, outcome }
    await mounted.settle()
    expect(outcomes(mounted)).toEqual([said])
  })

  it('copies each setup by hand, and marks only the one copied', async () => {
    const mounted = await setupShown()
    expect(mounted.find('pre code').textContent).toBe(SETUP.desktopJson)
    expect(copyLabels(mounted)).toEqual(['Copy', 'Copy'])
    mounted.findAll('.setup-block button')[1]?.click()
    await mounted.settle()
    expect(copyLabels(mounted)).toEqual(['Copy', 'Copied'])
    mounted.findAll('.setup-block button')[0]?.click()
    await mounted.settle()
    expect(copyLabels(mounted)).toEqual(['Copied', 'Copy'])
    expect(copied).toEqual([SETUP.desktopJson, SETUP.cli])
  })
})
