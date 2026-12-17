import { describe, expect, it } from 'vitest'
import type { ShimClient } from '../../../../src/Modules/Cli/Contract/ShimClient'
import { COMMANDS } from '../../../../src/Modules/Cli/Domain/Help/commands'
import CliSettings from '../../../../src/Modules/Cli/Renderer/CliSettings.vue'
import { type Mounted, mountComponent } from '../../../Shared/Ui/mountComponent'

type Refusal = 'foreign-file' | 'write-failed'

interface Shim {
  isInstalled: boolean
  isOnPath: boolean
  isStale: boolean
  refusal: Refusal | null
  // Main answers a change only once this settles.
  gate: Promise<void>
  readonly asked: string[]
}

const TARGET = '/home/someone/.local/bin/diffbro'

const NOTHING = (): void => undefined

interface Gate {
  readonly promise: Promise<void>
  readonly open: () => void
}

function newGate(): Gate {
  const opener = { open: NOTHING }
  const promise = new Promise<void>((resolve) => {
    opener.open = resolve
  })
  return {
    promise,
    open: (): void => {
      opener.open()
    }
  }
}

function newShim(changes: Partial<Shim> = {}): Shim {
  return {
    isInstalled: false,
    isOnPath: true,
    isStale: false,
    refusal: null,
    gate: Promise.resolve(),
    asked: [],
    ...changes
  }
}

type Changed = Awaited<ReturnType<ShimClient['installShim']>>

// Main, as each test scripts it.
const world: { shim: Shim } = { shim: newShim() }

async function changedTo(isInstalled: boolean): Promise<Changed> {
  await world.shim.gate
  if (world.shim.refusal !== null) return { ok: false, error: world.shim.refusal }
  world.shim.isInstalled = isInstalled
  return { ok: true, value: 'installed' }
}

type Status = Awaited<ReturnType<ShimClient['shimStatus']>>
type Removed = Awaited<ReturnType<ShimClient['removeShim']>>

const client: ShimClient = {
  shimStatus: (): Promise<Status> => {
    world.shim.asked.push('status')
    const { isInstalled, isOnPath, isStale } = world.shim
    return Promise.resolve({ ok: true, value: { isInstalled, target: TARGET, isOnPath, isStale } })
  },
  installShim: (): Promise<Changed> => {
    world.shim.asked.push('install')
    return changedTo(true)
  },
  removeShim: async (): Promise<Removed> => {
    world.shim.asked.push('remove')
    const changed = await changedTo(false)
    return changed.ok ? { ok: true, value: null } : changed
  }
}

type Settings = Mounted<{ client: ShimClient }>

async function settingsOver(shim: Shim): Promise<Settings> {
  world.shim = shim
  const mounted = mountComponent(CliSettings, { client })
  await mounted.settle()
  return mounted
}

const hints = (mounted: Settings): string[] =>
  mounted.findAll('p.setting-note').map((hint) => hint.textContent.trim())

const mainButton = (mounted: Settings): HTMLButtonElement =>
  mounted.find('.path-line > button', HTMLButtonElement)

const buttonsOf = (mounted: Settings): string[] =>
  mounted.findAll('.path-line > button').map((button) => button.textContent.trim())

describe('CliSettings', () => {
  it('shows where the command would go, and offers to install it', async () => {
    const mounted = await settingsOver(newShim())
    expect(mounted.find('.path code').textContent).toBe(TARGET)
    expect(mounted.find('.path code').getAttribute('title')).toBe(TARGET)
    expect(mounted.findAll('.badge')).toEqual([])
    expect(buttonsOf(mounted)).toEqual(['Install'])
    expect(mounted.find('.dialog-note').textContent).toBe(
      'Adds a diffbro command to your terminal.'
    )
    expect(mounted.find('.dialog-note code').textContent).toBe('diffbro')
    expect(mounted.find('.path-line > .path code').textContent).toBe(TARGET)
    expect(mounted.findAll('.btn-primary, .dialog-actions')).toEqual([])
    expect(hints(mounted)).toEqual([
      'Run diffbro help <command> in a terminal for the long form of any of these.'
    ])
  })

  it('lists every command beside its summary', async () => {
    const mounted = await settingsOver(newShim())
    const usages = mounted.findAll('dt code').map((usage) => usage.textContent)
    expect(usages).toEqual(COMMANDS.map(({ usage }) => usage))
    expect(mounted.findAll('dd')).toHaveLength(COMMANDS.length)
  })

  it('marks an installed command, and warns when the shell will not find it', async () => {
    const mounted = await settingsOver(newShim({ isInstalled: true, isOnPath: false }))
    expect(mounted.find('.badge').textContent).toBe('installed')
    expect(buttonsOf(mounted)).toEqual(['Reinstall', 'Remove'])
    expect(hints(mounted)[0]).toBe(
      'That folder isn’t on your PATH, so your shell won’t find diffbro by name.'
    )
  })

  it('says when an installed command is out of date', async () => {
    const mounted = await settingsOver(newShim({ isInstalled: true, isStale: true }))
    expect(hints(mounted)[0]).toBe(
      'This command was installed by an older build and needs reinstalling to work.'
    )
  })

  it('installs, then shows what main reports', async () => {
    const gate = newGate()
    const shim = newShim({ gate: gate.promise })
    const mounted = await settingsOver(shim)
    mainButton(mounted).click()
    await mounted.settle()
    expect(mainButton(mounted).disabled).toBe(true)
    gate.open()
    await mounted.settle()
    expect(shim.asked).toEqual(['status', 'install', 'status'])
    expect(mainButton(mounted).disabled).toBe(false)
    expect(buttonsOf(mounted)).toEqual(['Reinstall', 'Remove'])
  })

  it('removes an installed command', async () => {
    const shim = newShim({ isInstalled: true })
    const mounted = await settingsOver(shim)
    mounted.find('.path-line > button:last-child').click()
    await mounted.settle()
    expect(shim.asked).toEqual(['status', 'remove', 'status'])
    expect(buttonsOf(mounted)).toEqual(['Install'])
  })

  it.each([
    ['foreign-file', 'A different diffbro exists there.'],
    ['write-failed', 'Could not write the command.']
  ] as const)('names a %s refusal', async (refusal, shown) => {
    const mounted = await settingsOver(newShim({ refusal }))
    mainButton(mounted).click()
    await mounted.settle()
    expect(hints(mounted)).toContain(shown)
  })
})
