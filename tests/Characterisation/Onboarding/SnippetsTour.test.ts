import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type EffectScope, type Ref, effectScope, nextTick, ref } from 'vue'
import { useOnboardingStore } from '../../../src/App/RendererProcess/Onboarding/useOnboardingStore'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useSnippetStore } from '../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import { SAMPLE_LINE } from '../../../src/Modules/Onboarding/renderer'
import { tabContents } from '../../../src/Modules/Tabs/renderer'
import {
  type Box,
  type Measure,
  type TourStepView,
  useTourStep,
  windowShell
} from './composablesSubject'

const BOX: Box = { x: 10, y: 20, w: 60, h: 26 }
const DIALOG: Box = { x: 400, y: 200, w: 440, h: 220 }
const FILL_DIALOG = '[data-tour="fill-dialog"]'

interface Draft {
  id: string
  content: Ref<string>
}

const scopes: EffectScope[] = []
const drafts: string[] = []
const measure = vi.fn<Measure>()

const outsideFillDialog = (selector: string): Box | null => (selector === FILL_DIALOG ? null : BOX)
const onFillDialog = (selector: string): Box | null => (selector === FILL_DIALOG ? DIALOG : null)

const mount = (): TourStepView => {
  const scope = effectScope()
  scopes.push(scope)
  const view = scope.run(() => useTourStep({ measure }))
  if (!view) throw new Error('the step did not mount')
  return view
}

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  Reflect.set(window, 'api', {
    sealText: async ({ plaintext }: { plaintext: string }) =>
      Promise.resolve({ ok: true, value: { iv: 'iv', data: plaintext } }),
    openText: async ({ box }: { box: { ['data']: string } }) =>
      Promise.resolve({ ok: true, value: box.data })
  })
  measure.mockReset()
  measure.mockImplementation(outsideFillDialog)
  useTabsStore().init()
})
afterEach(() => {
  for (const scope of scopes.splice(0)) scope.stop()
  for (const id of drafts.splice(0)) tabContents.unregister(id)
  Reflect.deleteProperty(window, 'api')
})

const openDraft = (): Draft => {
  const id = useTabsStore().openSnippet({ id: null }) ?? ''
  const content = ref('')
  tabContents.register(
    id,
    () => ({
      name: '',
      content: content.value,
      language: 'auto',
      isSecret: false,
      snippetId: null
    }),
    (next) => {
      content.value = next
    }
  )
  drafts.push(id)
  return { id, content }
}

const type = async (draft: Draft, text: string): Promise<void> => {
  const { id, content } = draft
  content.value = text
  useTabsStore().setSnippetMeta(id, { dirty: true })
  await nextTick()
}

const atStart = async (): Promise<TourStepView> => {
  const view = mount()
  await useOnboardingStore().startTour('snippets')
  await nextTick()
  return view
}

const atBlank = async (): Promise<{ view: TourStepView; draft: Draft }> => {
  const view = await atStart()
  const draft = openDraft()
  await nextTick()
  return { view, draft }
}

const atCopy = async (): Promise<{ view: TourStepView; draft: Draft }> => {
  const { view, draft } = await atBlank()
  await type(draft, SAMPLE_LINE)
  useTabsStore().setSnippetMeta(draft.id, { snippetId: 'mine' })
  await nextTick()
  return { view, draft }
}

const stepId = (): string | undefined => useOnboardingStore().step?.id

describe('starting the Snippets tour', () => {
  it('shows the Snippets panel with the search cleared, on step 1 of 4', async () => {
    windowShell().sidebarQuery = 'conf'
    await atStart()
    const tour = useOnboardingStore()
    expect(useSettingsStore().sidebarPanel).toBe('snippets')
    expect(windowShell().sidebarQuery).toBe('')
    expect(stepId()).toBe('new')
    expect([tour.stepNumber, tour.stepCount]).toEqual([1, 4])
    expect(tour.labelKey).toBe('onboarding.snippets.label')
  })

  it('does not put the core tour’s sample offer up', async () => {
    await atStart()
    expect(useOnboardingStore().isOffering).toBe(false)
  })
})

describe('advancing the Snippets tour', () => {
  it('moves on when a new snippet editor opens, and follows that tab', async () => {
    const { draft } = await atBlank()
    expect(stepId()).toBe('blank')
    expect(useOnboardingStore().tourTabId).toBe(draft.id)
  })

  it('does not move on when an existing snippet opens', async () => {
    await atStart()
    useTabsStore().openSnippet({ id: 'saved-one' })
    await nextTick()
    expect(stepId()).toBe('new')
  })

  it('waits until the text holds a {{…}} blank', async () => {
    const { draft } = await atBlank()
    await type(draft, 'Deploying service to staging')
    expect(stepId()).toBe('blank')
    await type(draft, 'Deploying {{service}} to staging')
    expect(stepId()).toBe('name-save')
  })

  it('Use a sample fills exactly the sample line', async () => {
    const { draft } = await atBlank()
    useOnboardingStore().fillSample()
    expect(draft.content.value).toBe('Deploying {{service}} to staging on {{today}}')
  })

  it('moves on when this snippet is saved, and remembers which one it was', async () => {
    const { draft } = await atBlank()
    await type(draft, SAMPLE_LINE)
    useTabsStore().setSnippetMeta(draft.id, { snippetId: 'mine' })
    await nextTick()
    expect(stepId()).toBe('copy')
    expect(useOnboardingStore().snippetId).toBe('mine')
  })

  it('a save of another snippet does not advance', async () => {
    const { draft } = await atBlank()
    await type(draft, SAMPLE_LINE)
    const other = openDraft()
    await type(other, 'Another {{thing}}')
    useTabsStore().setSnippetMeta(other.id, { snippetId: 'theirs' })
    await nextTick()
    expect(stepId()).toBe('name-save')
  })

  it('cancel in Fill in waits on the Copy step', async () => {
    await atCopy()
    const snippets = useSnippetStore()
    snippets.pendingFill = { name: 'Deploy', content: SAMPLE_LINE, snippetId: 'mine' }
    await nextTick()
    snippets.pendingFill = null
    await nextTick()
    expect(useOnboardingStore().isRunning).toBe(true)
    expect(stepId()).toBe('copy')
  })

  it('a fill of another snippet does not finish it', async () => {
    await atCopy()
    windowShell().lastSnippetFill = { snippetId: 'theirs' }
    await nextTick()
    expect(stepId()).toBe('copy')
  })

  it('Copy filled finishes the tour, with no closing card', async () => {
    await atCopy()
    windowShell().lastSnippetFill = { snippetId: 'mine' }
    await nextTick()
    const tour = useOnboardingStore()
    expect(tour.isRunning).toBe(false)
    expect(tour.tours['snippets']).toBe('done')
    expect(tour.doneCard).toBeNull()
  })
})

describe('the Snippets tour off script', () => {
  it('closing its snippet tab before the last step ends it quietly as skipped', async () => {
    const { draft } = await atBlank()
    useTabsStore().closeMany([draft.id])
    await nextTick()
    const tour = useOnboardingStore()
    expect(tour.isRunning).toBe(false)
    expect(tour.tours['snippets']).toBe('skipped')
    expect(tour.doneCard).toBeNull()
  })

  it('Escape never ends it', async () => {
    await atBlank()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(stepId()).toBe('blank')
  })

  it('hides the coach mark while another tab is in front, and brings it back', async () => {
    const { view, draft } = await atBlank()
    const tabs = useTabsStore()
    tabs.newTab()
    view.remeasure()
    expect(view.visible.value).toBe(false)
    tabs.activate(draft.id)
    view.remeasure()
    expect(view.visible.value).toBe(true)
  })
})

describe('the Snippets tour’s coach marks', () => {
  it('rings + on the first step', async () => {
    const view = await atStart()
    view.remeasure()
    expect(measure).toHaveBeenCalledWith('[data-tour="snippet-new"]')
    expect(view.rings.value).toEqual([{ rect: BOX, zone: false }])
  })

  it('draws no ring around the editor on the blank step', async () => {
    const { view } = await atBlank()
    view.remeasure()
    expect(view.visible.value).toBe(true)
    expect(view.rings.value).toEqual([])
  })

  it('rings the name field and Save together', async () => {
    const { view, draft } = await atBlank()
    await type(draft, SAMPLE_LINE)
    view.remeasure()
    expect(measure).toHaveBeenCalledWith('[data-tour="snippet-name"]')
    expect(view.rings.value).toHaveLength(2)
  })

  it('moves beside the Fill in dialog while it is open, and back to Copy after', async () => {
    const { view } = await atCopy()
    view.remeasure()
    expect(view.step.value?.titleKey).toBe('onboarding.snippets.copy.title')
    measure.mockImplementation(onFillDialog)
    view.remeasure()
    expect(view.step.value?.titleKey).toBe('onboarding.snippets.fill.title')
    expect(view.rect.value).toEqual(DIALOG)
    expect(view.rings.value).toEqual([])
    measure.mockImplementation(outsideFillDialog)
    view.remeasure()
    expect(view.step.value?.titleKey).toBe('onboarding.snippets.copy.title')
  })
})
