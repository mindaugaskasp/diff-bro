import { describe, expect, it } from 'vitest'
import { type VNode, h } from 'vue'
import DepsDiffViewer from '../../../../../src/Modules/Comparison/Renderer/Components/DepsDiffViewer.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type Desk, openDesk } from './viewerDesk'

interface Pins {
  readonly direct: Readonly<Record<string, string>>
  readonly carried?: Readonly<Record<string, string>>
  readonly license?: string
  readonly dev?: string
}

function npmLock(pins: Pins): string {
  const packages: Record<string, object> = {
    '': { name: 'app', dependencies: pins.direct, devDependencies: { vitest: '^4.0.0' } },
    'node_modules/vitest': { version: pins.dev ?? '4.1.0', dev: true }
  }
  for (const [name, version] of Object.entries({ ...pins.direct, ...pins.carried })) {
    packages[`node_modules/${name}`] = { version, license: pins.license ?? 'MIT' }
  }
  return JSON.stringify({ name: 'app', lockfileVersion: 3, packages })
}

function deskWith(left: Pins, right: Pins): Desk {
  const opened = openDesk()
  opened.store.receive('left', {
    name: 'package-lock.json',
    path: '/a/package-lock.json',
    content: npmLock(left)
  })
  opened.store.receive('right', {
    name: 'package-lock.json',
    path: '/b/package-lock.json',
    content: npmLock(right)
  })
  return opened
}

const textOf = (element: Element): string => element.textContent.replaceAll(/\s+/g, ' ').trim()

const ORIGIN = { slots: { origin: (): VNode => h('i', { class: 'origin' }, 'from Ana') } }

describe('DepsDiffViewer', () => {
  it('seats what the shell says of where the diff came from in its band, ahead of the band’s end', () => {
    const { desk } = deskWith({ direct: { vue: '3.4.0' } }, { direct: { vue: '3.5.0' } })
    const viewer = mountComponent(DepsDiffViewer, { desk }, ORIGIN)
    expect(viewer.find('.status-band > .origin').nextElementSibling?.className).toContain(
      'band-end'
    )
  })

  it('draws nothing for sides that are no pair of lockfiles', () => {
    const { desk } = openDesk()
    expect(mountComponent(DepsDiffViewer, { desk }).root.querySelector('.deps-diff')).toBeNull()
  })

  it('says no dependency changed for the same pins', () => {
    const pins = { direct: { vue: '3.4.0' } }
    const { desk } = deskWith(pins, pins)
    const viewer = mountComponent(DepsDiffViewer, { desk })
    expect(textOf(viewer.find('.identical-row'))).toBe(
      'No dependency changed — the same versions, either side'
    )
  })

  it('lists what was asked for first, and folds the carried packages away', async () => {
    const { desk, captured } = deskWith(
      { direct: { vue: '3.4.0', old: '1.0.0' }, carried: { tiny: '1.0.0' } },
      {
        direct: { vue: '4.0.0', fresh: '2.0.0' },
        carried: { tiny: '1.1.0' },
        license: 'ISC',
        dev: '4.2.0'
      }
    )
    const viewer = mountComponent(DepsDiffViewer, { desk })
    expect(captured).toHaveLength(1)
    const names = (): string[] => viewer.findAll('.deps-name').map((name) => textOf(name))
    expect(names()).toEqual(['fresh', 'old', 'vitest', 'vue'])
    expect(viewer.findAll('.deps-tag').map((tag) => textOf(tag))).toContain('dev')
    expect(viewer.findAll('.deps-row.bumped .deps-step').map((step) => textOf(step))).toEqual([
      'minor',
      'major'
    ])
    expect(textOf(viewer.find('.deps-row.bumped .deps-license'))).toBe('ISC')
    const toggle = viewer.find('[data-testid="deps-transitive"]')
    expect(textOf(toggle)).toBe('Show 1 carried package')
    toggle.click()
    await viewer.settle()
    expect(names()).toContain('tiny')
    viewer.find('[data-testid="deps-transitive"]').click()
    await viewer.settle()
    expect(names()).not.toContain('tiny')
  })

  it('counts what moved in its band', () => {
    const { desk } = deskWith(
      { direct: { vue: '3.4.0', down: '2.0.0' } },
      { direct: { vue: '3.5.0', down: '1.0.0' } }
    )
    const band = textOf(mountComponent(DepsDiffViewer, { desk }).find('.status-band'))
    expect(band).toContain('1 bumped')
    expect(band).toContain('1 downgraded')
    expect(band).toContain('Asked for 2')
    expect(band).toContain('2 packages')
  })
})
