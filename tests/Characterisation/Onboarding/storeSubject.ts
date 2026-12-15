// The one file that knows where the progress of the tours and the daily
// tips is kept: the store that runs a tour step by step, offers the
// release tours and shows the daily tip. The suite beside it is frozen
// through the conversion; only these bindings move.
import { createPinia, setActivePinia } from 'pinia'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { tabContents } from '../../../src/Modules/Tabs/renderer'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useOnboardingStore } from '../../../src/App/RendererProcess/Onboarding/useOnboardingStore'
import { useUiStore } from '../../../src/App/RendererProcess/Window/useUiStore'

type Fields = Readonly<Record<string, unknown>>

interface TourStore {
  running: { id: string; index: number; tabId: string | null } | null
  sample: { tabId: string; files: { name: string; content: string }[] } | null
  sampleEntryId: string | null
  examples: { example: string; v2: string } | null
  snippetId: string | null
  doneCard: string | null
  releaseCard: string[] | null
  registry: Fields[]
  tipRegistry: Fields[]
  tips: Fields & { seen: string[]; known: string[]; shownOn: string | null }
  tipDue: string | null
  tipCard: string | null
  tipShowMe: string | null
  tours: Record<string, string>
  known: string[]
  version: string | null
  step: (Fields & { id: string }) | null
  stepNumber: number
  stepCount: number
  labelKey: string
  tourTabId: string | null
  isRunning: boolean
  isOffering: boolean
  pendingReleases: string[]
  tourRows: { tours: Fields[]; releases: { version: string; rows: Fields[] }[] }
  tipQueue: string[]
  tourOf: (id: string) => Fields | null
  tipOf: (id: string | null) => Fields | null
  init: () => void
  start: (id: string) => void
  take: (id: string) => Promise<void>
  replay: () => void
  startTour: (id: string) => Promise<void>
  loadSample: () => Promise<void>
  advance: (event: string) => void
  noteTourTab: (tabId: string, event: string) => void
  noteSampleSaved: (entryId: string) => void
  noteSnippetSaved: (id: string) => void
  fillSample: () => void
  skip: () => void
  finish: () => void
  noteOwnComparison: () => void
  dismissDone: () => void
  setOfferTours: (isOn: unknown) => void
  presentReleases: (ids: string[]) => void
  laterReleases: () => void
  dismissReleases: () => void
  showReleaseTour: () => Promise<void>
  openReleaseTours: () => void
  noteFront: (day: string) => void
  presentTip: () => void
  closeTip: () => void
  knowTip: () => void
  setShowTips: (isOn: unknown) => void
  bringBackTips: () => void
  showTip: () => void
  endShowMe: () => void
}

// What the progress file holds, as far as the suite reads it.
interface StoredProgress {
  readonly schema?: number
  readonly ['offerTours']?: boolean
  readonly tours?: Record<string, string>
  readonly ['offer']?: boolean
  readonly version?: string | null
  readonly known?: string[]
  readonly tips?: Fields
}

const SAMPLE = [
  { name: 'config-v1.json', path: null, content: '{"replicas":2}' },
  { name: 'config-v2.json', path: null, content: '{"replicas":3}' }
]

export interface TourDesk {
  tour: TourStore
  comparison: ReturnType<typeof useDiffStore>
  tabs: ReturnType<typeof useTabsStore>
  ui: {
    ['showSettingsDialog']: boolean
    settingsTab: string
    ['prefillFillDates']: boolean
    sidebarQuery: string
    sidebarTags: string[]
  }
  storedProgress: () => StoredProgress | null
  setDemoFiles: (files: object[]) => void
  // A tab mounted in the main area, with what is written into it.
  mountTab: (tabId: string) => string[]
}

// A window on a profile whose progress file holds what is given; none
// for a fresh install.
export function tourDesk(onboarding?: object): TourDesk {
  setActivePinia(createPinia())
  localStorage.clear()
  if (onboarding !== undefined)
    localStorage.setItem('diffbro.onboarding', JSON.stringify(onboarding))
  const demo = { files: SAMPLE.map((file) => ({ ...file })) as object[] }
  Reflect.set(window, 'api', {
    appVersion: '0.18.0',
    demoFiles: async (): Promise<object[]> =>
      Promise.resolve(demo.files.map((file) => ({ ...file }))),
    sealText: async ({ plaintext }: { plaintext: string }) =>
      Promise.resolve({ ok: true, value: { iv: 'iv', data: plaintext } })
  })
  useTabsStore().init()
  return {
    tour: useOnboardingStore() as unknown as TourStore,
    comparison: useDiffStore(),
    tabs: useTabsStore(),
    ui: useUiStore() as unknown as TourDesk['ui'],
    storedProgress: () =>
      JSON.parse(localStorage.getItem('diffbro.onboarding') ?? 'null') as Record<
        string,
        unknown
      > | null,
    setDemoFiles: (files): void => {
      demo.files = files
    },
    mountTab: (tabId): string[] => {
      const written: string[] = []
      const shown = {
        name: '',
        content: '',
        language: 'plaintext',
        isSecret: false,
        snippetId: null
      }
      tabContents.register(
        tabId,
        () => shown,
        (text) => written.push(text)
      )
      return written
    }
  }
}
