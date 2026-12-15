import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type EffectScope, effectScope, nextTick } from 'vue'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useOnboardingStore } from '../../../src/App/RendererProcess/Onboarding/useOnboardingStore'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useVaultStore } from '../../../src/App/RendererProcess/Vault/useVaultStore'
import {
  type Box,
  type Measure,
  type TourStepView,
  measureTarget,
  resolveSelector,
  useTourStep,
  windowShell
} from './composablesSubject'

const SAMPLE = [
  { name: 'config-v1.json', path: null, content: '{"replicas":2}' },
  { name: 'config-v2.json', path: null, content: '{"replicas":3}' }
]
const OWN = [
  { name: 'mine-a.txt', path: null, content: 'a' },
  { name: 'mine-b.txt', path: null, content: 'b' }
]
const BOX: Box = { x: 10, y: 20, w: 60, h: 26 }
const PROBE = '[data-tour="probe"]'

const scopes: EffectScope[] = []
const measure = vi.fn<Measure>()

const mount = (): TourStepView => {
  const scope = effectScope()
  scopes.push(scope)
  const view = scope.run(() => useTourStep({ measure }))
  if (!view) throw new Error('the step did not mount')
  return view
}

const ownFiles = (): typeof OWN => OWN.map((file) => ({ ...file }))

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  Reflect.set(window, 'api', {
    demoFiles: async (): Promise<typeof SAMPLE> =>
      Promise.resolve(SAMPLE.map((file) => ({ ...file }))),
    sealText: async ({ plaintext }: { plaintext: string }) =>
      Promise.resolve({ ok: true, value: { iv: 'iv', data: plaintext } })
  })
  measure.mockReset()
  measure.mockReturnValue(BOX)
  useTabsStore().init()
})
afterEach(() => {
  for (const scope of scopes.splice(0)) scope.stop()
  Reflect.deleteProperty(window, 'api')
})

const atSave = async (): Promise<TourStepView> => {
  const view = mount()
  await useOnboardingStore().loadSample()
  await nextTick()
  return view
}

const saveSample = async (name = 'config-v1.json ↔ config-v2.json'): Promise<string> => {
  const tabs = useTabsStore()
  const saved = await useVaultStore().save(name, 1, useDiffStore().snapshot(), ['example'])
  const id = saved ?? ''
  if (tabs.activeTab) tabs.activeTab.entryId = id
  await nextTick()
  return id
}

const stepId = (): string | undefined => useOnboardingStore().step?.id

describe('advancing', () => {
  it('moves from Save to Find when the sample is saved', async () => {
    await atSave()
    expect(stepId()).toBe('save')
    await saveSample()
    expect(stepId()).toBe('find')
  })

  it('ignores a save of any other comparison', async () => {
    await atSave()
    const tabs = useTabsStore()
    const sampleTab = tabs.activeId
    tabs.newTab()
    await useDiffStore().dropFiles(ownFiles())
    await saveSample('mine')
    expect(tabs.activeId).not.toBe(sampleTab)
    expect(stepId()).toBe('save')
  })

  it('finishes when the search narrows to the saved sample', async () => {
    await atSave()
    await saveSample()
    const tour = useOnboardingStore()
    const shell = windowShell()
    shell.sidebarQuery = 'zzz'
    await nextTick()
    expect(stepId()).toBe('find')
    shell.sidebarQuery = 'conf'
    await nextTick()
    expect(tour.isRunning).toBe(false)
    expect(tour.doneCard).toBe('core')
  })

  it('does not finish while a panel that lists no diffs is open', async () => {
    await atSave()
    await saveSample()
    useSettingsStore().setSidebarPanel('snippets')
    windowShell().sidebarQuery = 'conf'
    await nextTick()
    expect(stepId()).toBe('find')
  })
})

describe('going off script', () => {
  it('closing the sample tab before the last step ends the tour as skipped', async () => {
    await atSave()
    const tabs = useTabsStore()
    tabs.newTab()
    await useDiffStore().dropFiles(ownFiles())
    tabs.requestClose(useOnboardingStore().sample?.tabId ?? '')
    await nextTick()
    const tour = useOnboardingStore()
    expect(tour.isRunning).toBe(false)
    expect(tour.tours['core']).toBe('skipped')
    expect(tour.doneCard).toBeNull()
  })

  it('closing the only tab, which blanks it, also ends the tour', async () => {
    await atSave()
    const tabs = useTabsStore()
    tabs.requestClose(tabs.activeId ?? '')
    await nextTick()
    expect(useOnboardingStore().isRunning).toBe(false)
  })

  it('closing the sample tab on the last step leaves the tour running', async () => {
    await atSave()
    await saveSample()
    const tabs = useTabsStore()
    tabs.requestClose(tabs.activeId ?? '')
    await nextTick()
    expect(stepId()).toBe('find')
  })

  it('replacing the sample with files of one’s own makes it the user’s comparison', async () => {
    await atSave()
    useDiffStore().receive('right', { name: 'mine-b.txt', path: null, content: 'b' })
    await nextTick()
    expect(useTabsStore().activeTab?.sample).toBe(false)
    expect(useOnboardingStore().isRunning).toBe(false)
  })

  it('Escape never ends a tour', async () => {
    await atSave()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(stepId()).toBe('save')
  })

  it('a comparison of one’s own closes the offer', async () => {
    mount()
    const tour = useOnboardingStore()
    expect(tour.isOffering).toBe(true)
    await useDiffStore().dropFiles(ownFiles())
    await nextTick()
    expect(tour.isOffering).toBe(false)
  })

  it('loading the sample does not count as a comparison of one’s own', async () => {
    await atSave()
    expect(useOnboardingStore().offer).toBe(true)
  })
})

describe('the coach mark and its target', () => {
  it('shows the step on its measured target', async () => {
    const view = await atSave()
    view.remeasure()
    expect(view.step.value?.id).toBe('save')
    expect(view.visible.value).toBe(true)
    expect(view.rect.value).toEqual(BOX)
    expect(measure).toHaveBeenCalledWith('[data-tour="save"]')
  })

  it('hides while the target is off screen and comes back with it', async () => {
    const view = await atSave()
    measure.mockReturnValue(null)
    view.remeasure()
    expect(view.visible.value).toBe(false)
    measure.mockReturnValue(BOX)
    view.remeasure()
    expect(view.visible.value).toBe(true)
  })

  it('hides while another tab is on screen, and returns with the sample tab', async () => {
    const view = await atSave()
    const tabs = useTabsStore()
    const sampleTab = tabs.activeId
    tabs.newTab()
    view.remeasure()
    expect(view.visible.value).toBe(false)
    tabs.activate(sampleTab ?? '')
    view.remeasure()
    expect(view.visible.value).toBe(true)
  })

  it('draws no coach mark for the inline offer', () => {
    const view = mount()
    useOnboardingStore().start('core')
    view.remeasure()
    expect(view.step.value).toBeNull()
    expect(view.visible.value).toBe(false)
  })

  it('records the decided offer as it mounts', () => {
    mount()
    const kept: unknown = JSON.parse(localStorage.getItem('diffbro.onboarding') ?? 'null')
    expect(kept).toMatchObject({ schema: 2 })
  })
})

const placeProbe = (box: Box): HTMLButtonElement => {
  const probe = document.createElement('button')
  probe.dataset['tour'] = 'probe'
  probe.getBoundingClientRect = (): DOMRect => ({
    x: box.x,
    y: box.y,
    left: box.x,
    top: box.y,
    width: box.w,
    height: box.h,
    right: box.x + box.w,
    bottom: box.y + box.h,
    toJSON: (): object => ({})
  })
  document.body.append(probe)
  return probe
}

const answerHitTest = (hit: Element): void => {
  Reflect.set(document, 'elementFromPoint', (): Element => hit)
}

describe('measuring a target on the page', () => {
  afterEach(() => {
    document.body.replaceChildren()
    Reflect.deleteProperty(document, 'elementFromPoint')
  })

  it('is null for a target that is not there', () => {
    expect(measureTarget(PROBE)).toBeNull()
  })

  it('is null for a target with no size or outside the window', () => {
    placeProbe({ x: 10, y: 10, w: 0, h: 0 })
    expect(measureTarget(PROBE)).toBeNull()
    document.body.replaceChildren()
    placeProbe({ x: 10, y: -80, w: 40, h: 20 })
    expect(measureTarget(PROBE)).toBeNull()
  })

  it('is null while something else covers its centre', () => {
    placeProbe(BOX)
    answerHitTest(document.body)
    expect(measureTarget(PROBE)).toBeNull()
  })

  it('gives the box of a visible, uncovered target', () => {
    answerHitTest(placeProbe(BOX))
    expect(measureTarget(PROBE)).toEqual(BOX)
  })
})

describe('resolving a step’s selector', () => {
  it('puts the Diagrams tour’s snippet ids in for {example} and {v2}', () => {
    const examples = { example: 'e1', v2: 'e2' }
    expect(resolveSelector('[data-snippet-id="{example}"]', examples)).toBe(
      '[data-snippet-id="e1"]'
    )
    expect(resolveSelector('{v2}|{example}', examples)).toBe('e2|e1')
  })

  it('leaves a selector with no placeholder as it is', () => {
    expect(resolveSelector('[data-tour="save"]', null)).toBe('[data-tour="save"]')
  })

  it('blanks a placeholder it has no id for, or any while there are no examples', () => {
    expect(resolveSelector('[x="{other}"]', { example: 'e1', v2: 'e2' })).toBe('[x=""]')
    expect(resolveSelector('[x="{example}"]', null)).toBe('[x=""]')
  })
})
