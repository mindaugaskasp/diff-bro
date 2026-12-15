import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type EffectScope, effectScope, nextTick } from 'vue'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useOnboardingStore } from '../../../src/App/RendererProcess/Onboarding/useOnboardingStore'
import { useSnippetStore } from '../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import {
  type Box,
  type Measure,
  type Ring,
  type TourStepView,
  useTourStep
} from './composablesSubject'

const BOX: Box = { x: 10, y: 20, w: 60, h: 26 }
const ORIGINAL = 'Example — Mermaid diagram'
const DIAGRAM_V2 = 'Example — Mermaid diagram, v2'
const PROMPT = 'Example — Claude review prompt'

const scopes: EffectScope[] = []
const measure = vi.fn<Measure>()

const flush = async (): Promise<void> => {
  for (let tick = 0; tick < 4; tick += 1) await nextTick()
}
const idOf = (name: string): string =>
  useSnippetStore().entries.find((entry) => entry.name === name)?.id ?? ''

beforeEach(async () => {
  setActivePinia(createPinia())
  localStorage.clear()
  Reflect.set(window, 'api', {
    sealText: async ({ plaintext }: { plaintext: string }) =>
      Promise.resolve({ ok: true, value: { iv: 'iv', data: plaintext } }),
    openText: async ({ box }: { box: { ['data']: string } }) =>
      Promise.resolve({ ok: true, value: box.data })
  })
  measure.mockReset()
  measure.mockReturnValue(BOX)
  useTabsStore().init()
  await useSnippetStore().seedExamples()
})
afterEach(() => {
  for (const scope of scopes.splice(0)) scope.stop()
  Reflect.deleteProperty(window, 'api')
})

const atStart = async (): Promise<TourStepView> => {
  const scope = effectScope()
  scopes.push(scope)
  const view = scope.run(() => useTourStep({ measure }))
  if (!view) throw new Error('the step did not mount')
  await useOnboardingStore().startTour('diagrams')
  await flush()
  return view
}

const atCompare = async (): Promise<TourStepView> => {
  const view = await atStart()
  useTabsStore().openSnippet({ id: idOf(ORIGINAL) }, ORIGINAL)
  await flush()
  return view
}

const atDrop = async (): Promise<TourStepView> => {
  const view = await atCompare()
  await useDiffStore().dropSnippets([idOf(ORIGINAL)], 'left')
  await flush()
  return view
}

const stepId = (): string | undefined => useOnboardingStore().step?.id

describe('starting the Diagrams tour', () => {
  it('finds both example diagrams', async () => {
    await atStart()
    const tour = useOnboardingStore()
    expect(tour.examples).toEqual({ example: idOf(ORIGINAL), v2: idOf(DIAGRAM_V2) })
    expect(stepId()).toBe('open')
    expect(tour.labelKey).toBe('onboarding.diagrams.label')
  })

  it('puts a missing example back before it starts, tagged example', async () => {
    useSnippetStore().remove(idOf(DIAGRAM_V2))
    await atStart()
    const restored = useSnippetStore().entries.find((entry) => entry.name === DIAGRAM_V2)
    expect(restored?.tags).toContain('example')
    expect(useOnboardingStore().examples?.v2).toBe(restored?.id)
  })
})

describe('advancing the Diagrams tour', () => {
  it('moves on when the example diagram opens', async () => {
    await atCompare()
    expect(stepId()).toBe('compare')
    expect(useOnboardingStore().tourTabId).toBe(useTabsStore().activeId)
  })

  it('does not move on when v2 opens instead', async () => {
    await atStart()
    useTabsStore().openSnippet({ id: idOf(DIAGRAM_V2) }, DIAGRAM_V2)
    await flush()
    expect(stepId()).toBe('open')
  })

  it('moves on when a comparison opens with the example on the left', async () => {
    await atDrop()
    expect(stepId()).toBe('drop')
    expect(useDiffStore().left?.snippetId).toBe(idOf(ORIGINAL))
    expect(useOnboardingStore().tourTabId).toBe(useTabsStore().activeId)
  })

  it('finishes on v2 dropped on the right, in the diagram view, with its card', async () => {
    await atDrop()
    await useDiffStore().dropSnippets([idOf(DIAGRAM_V2)], 'right')
    await flush()
    const tour = useOnboardingStore()
    expect(tour.isRunning).toBe(false)
    expect(tour.tours['diagrams']).toBe('done')
    expect(tour.doneCard).toBe('diagrams')
    expect(useDiffStore().comparableKind()).toBe('diagram')
  })

  it('does not finish when another snippet is dropped on the right', async () => {
    await atDrop()
    await useDiffStore().dropSnippets([idOf(PROMPT)], 'right')
    await flush()
    expect(stepId()).toBe('drop')
  })
})

describe('the Diagrams tour off script', () => {
  it('closing the example’s tab before comparing ends it quietly as skipped', async () => {
    await atCompare()
    const tabs = useTabsStore()
    tabs.closeMany([tabs.activeId ?? ''])
    await flush()
    const tour = useOnboardingStore()
    expect(tour.isRunning).toBe(false)
    expect(tour.tours['diagrams']).toBe('skipped')
    expect(tour.doneCard).toBeNull()
  })

  it('closing the comparison before v2 is dropped ends it quietly as skipped', async () => {
    await atDrop()
    const tabs = useTabsStore()
    tabs.closeMany([tabs.activeId ?? ''])
    await flush()
    expect(useOnboardingStore().tours['diagrams']).toBe('skipped')
  })
})

describe('the Diagrams tour’s coach marks', () => {
  it('rings the example’s own row', async () => {
    const view = await atStart()
    view.remeasure()
    expect(measure).toHaveBeenCalledWith(`[data-snippet-id="${idOf(ORIGINAL)}"]`)
    expect(view.visible.value).toBe(true)
  })

  it('outlines the right pane as a zone and rings the v2 row', async () => {
    const view = await atDrop()
    view.remeasure()
    expect(measure).toHaveBeenCalledWith('[data-tour="pane-right"]')
    expect(measure).toHaveBeenCalledWith(`[data-snippet-id="${idOf(DIAGRAM_V2)}"]`)
    const zoneThenRow: Ring[] = [
      { rect: BOX, zone: true },
      { rect: BOX, zone: false }
    ]
    expect(view.rings.value).toEqual(zoneThenRow)
  })
})
