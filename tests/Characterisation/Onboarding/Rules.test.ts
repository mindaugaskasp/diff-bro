import { describe, expect, it } from 'vitest'
import {
  COACH_WIDTH,
  SAMPLE_LINE,
  SCHEMA,
  TIPS,
  TOURS,
  type TipState,
  type Tour,
  broughtBackTips,
  coachPlacement,
  compareVersions,
  endedTours,
  isFreshProfile,
  isNewTour,
  isOfferOpen,
  isSampleFound,
  isTipDue,
  isTipQuiet,
  knewTip,
  localDay,
  onboardingOf,
  pendingReleases,
  presentedTips,
  releaseOffer,
  settledReleases,
  storedOnboarding,
  tipQueue,
  tipsOf,
  tourById,
  tourRows,
  tourStatus
} from './rulesSubject'

const STAGE = { w: 1200, h: 800 }

describe('where a coach mark sits', () => {
  it('is under its target, pointing up at its middle, and kept inside the stage', () => {
    expect(
      coachPlacement({ rect: { x: 400, y: 100, w: 100, h: 40 }, height: 120, stage: STAGE })
    ).toEqual({
      left: 300,
      top: 154,
      pointer: 'up',
      offset: 150
    })
    expect(
      coachPlacement({
        rect: { x: 0, y: 100, w: 40, h: 40 },
        side: 'bottom',
        height: 120,
        stage: STAGE
      })
    ).toEqual({
      left: 8,
      top: 154,
      pointer: 'up',
      offset: 18
    })
    expect(
      coachPlacement({ rect: { x: 1180, y: 100, w: 20, h: 40 }, height: 120, stage: STAGE })
    ).toEqual({
      left: 892,
      top: 154,
      pointer: 'up',
      offset: 282
    })
    expect(COACH_WIDTH).toBe(300)
  })

  it('is over its target, pointing down, when told so', () => {
    expect(
      coachPlacement({
        rect: { x: 400, y: 500, w: 100, h: 40 },
        side: 'top',
        height: 120,
        stage: STAGE
      })
    ).toEqual({
      left: 300,
      top: 366,
      pointer: 'down',
      offset: 150
    })
  })

  it('is to the right of its target, pointing left at its middle, kept inside the stage', () => {
    expect(
      coachPlacement({
        rect: { x: 100, y: 300, w: 200, h: 40 },
        side: 'right',
        height: 120,
        stage: STAGE
      })
    ).toEqual({
      left: 314,
      top: 294,
      pointer: 'left',
      offset: 26
    })
    expect(
      coachPlacement({
        rect: { x: 100, y: 0, w: 200, h: 10 },
        side: 'right',
        height: 120,
        stage: STAGE
      })
    ).toEqual({
      left: 314,
      top: 8,
      pointer: 'left',
      offset: 18
    })
    expect(
      coachPlacement({
        rect: { x: 100, y: 780, w: 200, h: 10 },
        side: 'right',
        height: 120,
        stage: STAGE
      })
    ).toEqual({
      left: 314,
      top: 672,
      pointer: 'left',
      offset: 102
    })
    expect(
      coachPlacement({
        rect: { x: 100, y: 300, w: 200, h: 40 },
        side: 'right',
        height: 900,
        stage: STAGE
      }).top
    ).toBe(8)
  })

  it('is inside a wide target past its first line, and low in a drop zone with no pointer', () => {
    expect(
      coachPlacement({
        rect: { x: 100, y: 200, w: 1000, h: 400 },
        side: 'inside',
        height: 120,
        stage: STAGE
      })
    ).toEqual({
      left: 520,
      top: 208,
      pointer: 'left',
      offset: 18
    })
    expect(
      coachPlacement({
        rect: { x: 100, y: 200, w: 500, h: 400 },
        side: 'inside',
        height: 120,
        stage: STAGE
      }).left
    ).toBe(286)
    expect(
      coachPlacement({
        rect: { x: 100, y: 200, w: 200, h: 400 },
        side: 'inside',
        height: 120,
        stage: STAGE
      }).left
    ).toBe(108)
    expect(
      coachPlacement({
        rect: { x: 100, y: 200, w: 600, h: 400 },
        side: 'zone',
        height: 120,
        stage: STAGE
      })
    ).toEqual({
      left: 250,
      top: 440,
      pointer: 'none',
      offset: 0
    })
  })
})

describe('the tours on offer', () => {
  it('are the core tour, then Snippets and Diagrams, none of them a release', () => {
    expect(TOURS.map((tour) => [tour.id, tour.introducedIn, tour['release'] ?? false])).toEqual([
      ['core', '0.16.0', false],
      ['snippets', '0.16.0', false],
      ['diagrams', '0.16.0', false]
    ])
    expect(TOURS.map((tour) => tour.steps.map((step) => step['id']))).toEqual([
      ['drop', 'save', 'find'],
      ['new', 'blank', 'name-save', 'copy'],
      ['open', 'compare', 'drop']
    ])
    expect([tourById('snippets')?.id, tourById('nope'), tourById(undefined)]).toEqual([
      'snippets',
      null,
      null
    ])
    expect(SAMPLE_LINE).toBe('Deploying {{service}} to staging on {{today}}')
  })

  it('name every step and card by keys of the catalogue, and each step what it waits for', () => {
    for (const tour of TOURS) {
      expect(String(tour['nameKey'])).toMatch(/^onboarding\./)
      for (const step of tour.steps) {
        expect([typeof step['advanceOn'], String(step['titleKey'])]).toEqual([
          'string',
          expect.stringMatching(/^onboarding\./)
        ])
      }
    }
    expect(tourById('core')?.['doneCard']).toMatchObject({ next: ['snippets', 'diagrams'] })
  })
})

const LIBRARY = { diffs: 0, snippets: [{ tags: ['example'] }] }

describe('a profile that is fresh', () => {
  it('has no progress kept, no diff, and no snippet but the examples', () => {
    expect([
      isFreshProfile(null, LIBRARY),
      isFreshProfile({}, LIBRARY),
      isFreshProfile(null, { diffs: 1, snippets: [] }),
      isFreshProfile(null, { diffs: 0, snippets: [{ tags: ['work'] }] }),
      isFreshProfile(null, { diffs: 0, snippets: [{}] })
    ]).toEqual([true, false, false, false, false])
  })
})

describe('the progress a file holds', () => {
  it('is a fresh start where the file is of another schema, offering the tour only to a fresh profile', () => {
    expect(onboardingOf(null, LIBRARY)).toEqual({
      shouldOfferTours: true,
      tours: {},
      isOfferPending: true,
      version: null,
      known: [],
      isCurrent: false
    })
    expect(onboardingOf({ schema: 1, offer: true }, LIBRARY)['isOfferPending']).toBe(false)
    expect(SCHEMA).toBe(2)
  })

  it('is read back into range where it is of this schema', () => {
    expect(
      onboardingOf(
        {
          schema: 2,
          offerTours: false,
          tours: { core: 'done', snippets: 'skipped', diagrams: 'half', other: 3 },
          offer: true,
          version: '0.17.0',
          known: ['a', 7, 'b']
        },
        LIBRARY
      )
    ).toEqual({
      shouldOfferTours: false,
      tours: { core: 'done', snippets: 'skipped' },
      isOfferPending: true,
      version: '0.17.0',
      known: ['a', 'b'],
      isCurrent: true
    })
    expect(
      onboardingOf({ schema: 2, tours: 'x', offer: 'yes', version: 7, known: 'a' }, LIBRARY)
    ).toEqual({
      shouldOfferTours: true,
      tours: {},
      isOfferPending: false,
      version: null,
      known: [],
      isCurrent: true
    })
  })

  it('is written with its schema and nothing that is not kept', () => {
    expect(
      storedOnboarding({
        shouldOfferTours: true,
        tours: { core: 'done' },
        isOfferPending: false,
        version: '0.17.0',
        known: ['x'],
        tips: { on: true },
        isCurrent: true
      })
    ).toEqual({
      schema: 2,
      offerTours: true,
      tours: { core: 'done' },
      offer: false,
      version: '0.17.0',
      known: ['x'],
      tips: { on: true }
    })
  })
})

describe('how a tour ended', () => {
  it('is never until it ends, and a tour done stays done when skipped later', () => {
    expect([tourStatus({}, 'core'), tourStatus({ core: 'skipped' }, 'core')]).toEqual([
      'never',
      'skipped'
    ])
    expect(endedTours({ core: 'done' }, 'core', 'skipped')).toEqual({ core: 'done' })
    expect(endedTours({ core: 'skipped', snippets: 'done' }, 'core', 'done')).toEqual({
      core: 'done',
      snippets: 'done'
    })
    expect(endedTours({}, 'snippets', 'skipped')).toEqual({ snippets: 'skipped' })
  })

  it('leaves the offer open while one is pending and the core tour never ran', () => {
    expect([
      isOfferOpen({ isOfferPending: true, tours: {} }),
      isOfferOpen({ isOfferPending: true, tours: { core: 'skipped' } }),
      isOfferOpen({ isOfferPending: false, tours: {} })
    ]).toEqual([true, false, false])
  })
})

describe('the sample found in the sidebar', () => {
  it('is found where the query is part of its name, in the diffs or on Home', () => {
    expect(
      [
        { query: 'Nightly', panel: 'diffs', name: 'Nightly config' },
        { query: '  conf ', panel: 'home', name: 'Nightly config' },
        { query: 'conf', panel: 'snippets', name: 'Nightly config' },
        { query: '#conf', panel: 'diffs', name: 'Nightly config' },
        { query: '', panel: 'diffs', name: 'Nightly config' },
        { query: 'conf', panel: 'diffs', name: '' },
        { query: null, panel: 'diffs', name: 'x' },
        { query: 'zzz', panel: 'diffs', name: 'Nightly config' }
      ].map((seen) => isSampleFound(seen))
    ).toEqual([true, true, false, false, false, false, false, false])
  })
})

describe('two versions', () => {
  it('compare part by part, a missing or unreadable part being nought', () => {
    expect(
      [
        ['0.16.0', '0.16.0'],
        ['0.16.0', '0.17.0'],
        ['0.17.1', '0.17.0'],
        ['1.0', '0.99.99'],
        ['0.17', '0.17.0'],
        ['0.x.1', '0.0.1'],
        [undefined, '0.0.0']
      ].map(([older, newer]) => Math.sign(compareVersions(older, newer)))
    ).toEqual([0, -1, 1, 1, 0, 0, 0])
    expect(compareVersions('0.19.0', '0.17.0')).toBe(2)
  })
})

const RELEASE = (id: string, introducedIn: string): Tour => ({
  id,
  introducedIn,
  release: true,
  steps: [{}, {}],
  nameKey: `n.${id}`,
  summaryKey: `s.${id}`,
  hue: 'h',
  icon: 'i'
})
const REGISTRY = [
  ...TOURS,
  RELEASE('r17', '0.17.0'),
  RELEASE('r18', '0.18.0'),
  RELEASE('r18b', '0.18.0'),
  RELEASE('r20', '0.20.0')
]
const NO_IDS: readonly string[] = []
const tourIn = (id: string): Tour => {
  const tour = REGISTRY.find((offered) => offered.id === id)
  if (!tour) throw new Error(`no tour ${id}`)
  return tour
}
const STATE = {
  shouldOfferTours: true,
  tours: {},
  isOfferPending: false,
  version: '0.17.0',
  known: NO_IDS
}

describe('the releases a profile has yet to be offered', () => {
  it('are known all at once on a profile with no version yet', () => {
    expect(settledReleases({ ...STATE, version: null, known: ['x'] }, REGISTRY, '0.18.0')).toEqual({
      version: '0.18.0',
      known: ['x', 'r17', 'r18', 'r18b']
    })
  })

  it('keep the version tours were last offered at, unless the offer is switched off', () => {
    expect(settledReleases(STATE, REGISTRY, '0.18.0')).toEqual({ version: '0.17.0', known: [] })
    expect(settledReleases({ ...STATE, shouldOfferTours: false }, REGISTRY, '0.18.0')).toEqual({
      version: '0.18.0',
      known: []
    })
  })

  it('are those shipped since, installed, never run and not known', () => {
    expect(pendingReleases(STATE, REGISTRY, '0.18.0')).toEqual(['r18', 'r18b'])
    expect(
      pendingReleases({ ...STATE, tours: { r18: 'skipped' }, known: ['r18b'] }, REGISTRY, '0.18.0')
    ).toEqual([])
    expect(pendingReleases({ ...STATE, shouldOfferTours: false }, REGISTRY, '0.18.0')).toEqual([])
    expect(pendingReleases({ ...STATE, version: null }, REGISTRY, '0.18.0')).toEqual([])
    expect(pendingReleases(STATE, REGISTRY, '0.20.0')).toEqual(['r18', 'r18b', 'r20'])
  })

  it('are offered only while nothing else holds the window', () => {
    const pending = ['r18']
    expect([
      releaseOffer(pending, { isRunning: false, isDialogOpen: false, hasDoneCard: false }),
      releaseOffer(pending, { isRunning: true, isDialogOpen: false, hasDoneCard: false }),
      releaseOffer(pending, { isRunning: false, isDialogOpen: true, hasDoneCard: false }),
      releaseOffer(pending, { isRunning: false, isDialogOpen: false, hasDoneCard: true })
    ]).toEqual([['r18'], [], [], []])
  })

  it('are new where installed and neither run nor known', () => {
    const r18 = tourIn('r18')
    expect([
      isNewTour(STATE, r18, '0.18.0'),
      isNewTour(STATE, r18, '0.17.0'),
      isNewTour({ ...STATE, tours: { r18: 'done' } }, r18, '0.18.0'),
      isNewTour({ ...STATE, known: ['r18'] }, r18, '0.18.0'),
      isNewTour(STATE, tourIn('core'), '0.18.0')
    ]).toEqual([true, false, false, false, false])
  })
})

describe('the rows of the tours in the settings', () => {
  it('are the tours, then the releases installed by version, newest first', () => {
    const rows = tourRows({ ...STATE, tours: { core: 'done' } }, REGISTRY, '0.18.0')
    expect(rows.tours.map((row) => [row.id, row.isDone, row.isNew, row['steps']])).toEqual([
      ['core', true, false, 3],
      ['snippets', false, false, 4],
      ['diagrams', false, false, 3]
    ])
    expect(rows.tours[0]).toMatchObject({
      nameKey: 'onboarding.core.name',
      hue: 'diff',
      icon: 'diff'
    })
    expect(
      rows.releases.map((release) => [
        release.version,
        release.rows.map((row) => [row.id, row.isNew])
      ])
    ).toEqual([
      [
        '0.18.0',
        [
          ['r18', true],
          ['r18b', true]
        ]
      ],
      ['0.17.0', [['r17', true]]]
    ])
  })
})

const TIP_STATE: TipState = {
  isOn: true,
  known: [],
  seen: [],
  shownOn: null,
  since: null
}

describe('the daily tips, as a file holds them', () => {
  it('are on, none seen, where the file says nothing, and begin on the day given', () => {
    expect(tipsOf(null)).toEqual(TIP_STATE)
    expect(tipsOf(undefined, '2026-12-13')).toEqual({ ...TIP_STATE, since: '2026-12-13' })
  })

  it('are read back into range', () => {
    expect(
      tipsOf({ on: false, known: ['a', 7], seen: 'b', shownOn: '2026-12-12', since: 5 }, 'x')
    ).toEqual({
      isOn: false,
      known: ['a'],
      seen: [],
      shownOn: '2026-12-12',
      since: 'x'
    })
    expect(tipsOf({ on: 0, since: '2026-01-01' }).isOn).toBe(true)
  })

  it('name a day by its local date', () => {
    expect([localDay(new Date(2026, 0, 5)), localDay(new Date(2026, 11, 31, 23, 59))]).toEqual([
      '2026-01-05',
      '2026-12-31'
    ])
  })
})

describe('when a tip is shown', () => {
  it('is once a day, while tips are on', () => {
    expect([
      isTipDue(TIP_STATE, '2026-12-13'),
      isTipDue({ ...TIP_STATE, shownOn: '2026-12-13' }, '2026-12-13'),
      isTipDue({ ...TIP_STATE, isOn: false }, '2026-12-13')
    ]).toEqual([true, false, false])
  })

  it('is never over a tour, a card, a dialog, or the first day the tour is offered', () => {
    const calm = {
      isRunning: false,
      hasDoneCard: false,
      hasReleaseCard: false,
      isDialogOpen: false,
      isOffering: false,
      isFirstDay: false
    }
    expect([
      isTipQuiet(calm),
      isTipQuiet({ ...calm, isRunning: true }),
      isTipQuiet({ ...calm, hasDoneCard: true }),
      isTipQuiet({ ...calm, hasReleaseCard: true }),
      isTipQuiet({ ...calm, isDialogOpen: true }),
      isTipQuiet({ ...calm, isOffering: true }),
      isTipQuiet({ ...calm, isFirstDay: true }),
      isTipQuiet({ ...calm, isOffering: true, isFirstDay: true })
    ]).toEqual([true, false, false, false, false, true, true, false])
  })
})

describe('the queue of tips', () => {
  const tips = [
    { id: 'a' },
    { id: 'r16', release: true, introducedIn: '0.16.0' },
    { id: 'b' },
    { id: 'r17', release: true, introducedIn: '0.17.0' },
    { id: 'r17b', release: true, introducedIn: '0.17.2' },
    { id: 'r18', release: true, introducedIn: '0.18.0' }
  ]

  it('puts the running release’s own first, newest first, then the rest in order', () => {
    expect(tipQueue(TIP_STATE, tips, '0.17.3')).toEqual(['r17b', 'r17', 'a', 'r16', 'b'])
  })

  it('leaves out what was seen, known, or is not installed yet', () => {
    expect(tipQueue({ ...TIP_STATE, seen: ['a'], known: ['r17'] }, tips, '0.17.0')).toEqual([
      'r16',
      'b'
    ])
  })

  it('is the five tips of the app in their order, the hash scope first', () => {
    expect(TIPS.map((tip) => tip.id)).toEqual([
      'hash-scope-search',
      'snippet-colour',
      'name-placeholders',
      'quick-look-tools',
      'mermaid-repair'
    ])
    expect(tipQueue(TIP_STATE, TIPS, '0.22.0')).toEqual(TIPS.map((tip) => tip.id))
  })
})

describe('a tip, once it is shown, known, or brought back', () => {
  it('is seen once, with the day it was shown', () => {
    const shown = presentedTips(presentedTips(TIP_STATE, 'a', '2026-12-12'), 'a', '2026-12-13')
    expect([shown.seen, shown.shownOn]).toEqual([['a'], '2026-12-13'])
  })

  it('is known once', () => {
    expect(knewTip(knewTip(TIP_STATE, 'a'), 'a').known).toEqual(['a'])
  })

  it('comes back with the rest it was known with, and the seen ones stay seen', () => {
    const state = { ...TIP_STATE, known: ['a', 'b'], seen: ['a', 'c'] }
    expect(broughtBackTips(state)).toEqual({ ...state, known: [], seen: ['c'] })
  })
})
