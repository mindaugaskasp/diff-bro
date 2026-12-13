import { describe, expect, it } from 'vitest'
import { type TourDesk, tourDesk } from './storeSubject'

const OWN_PAIR = [
  { name: 'a.txt', path: null, content: 'a' },
  { name: 'b.txt', path: null, content: 'b' }
]
const release = (id: string, introducedIn: string): Record<string, unknown> => ({
  id,
  introducedIn,
  release: true,
  nameKey: 'onboarding.snippets.name',
  labelKey: 'onboarding.snippets.label',
  summaryKey: 's',
  hue: 'snippet',
  icon: 'code',
  steps: [
    { id: 'one', advanceOn: 'fixture-one', target: '[data-tour="search"]', titleKey: 't' },
    { id: 'two', advanceOn: 'fixture-two', target: '[data-tour="search"]', titleKey: 't' }
  ]
})
const DONE_CORE = { schema: 2, tours: { core: 'done' }, offer: false }

describe('the offer of the core tour', () => {
  it('is open on a fresh install, before anything runs, and is kept on init', () => {
    const desk = tourDesk()
    expect([desk.tour.isOffering, desk.tour.isRunning]).toEqual([true, false])
    desk.tour.init()
    expect(desk.storedProgress()).toMatchObject({ schema: 2, offer: true, version: '0.18.0' })
  })

  it('is shut for a profile from an older build, whose file is written in the new shape on init', () => {
    const desk = tourDesk({ showTips: false, tourStep: 2, seenVersion: '0.5.0' })
    expect(desk.tour.isOffering).toBe(false)
    desk.tour.init()
    expect(desk.storedProgress()).toEqual({
      schema: 2,
      offerTours: true,
      tours: {},
      offer: false,
      version: '0.18.0',
      known: [],
      tips: { on: true, known: [], seen: [], shownOn: null, since: null }
    })
  })

  it('is written again on init where the version moved, with the offer switched off', () => {
    const desk = tourDesk({
      schema: 2,
      offerTours: false,
      tours: {},
      offer: false,
      version: '0.16.0'
    })
    desk.tour.init()
    expect(desk.storedProgress()).toMatchObject({ version: '0.18.0', offerTours: false })
  })

  it('is written again on init where a release tour became known', () => {
    const desk = tourDesk({ schema: 2, tours: {}, offer: false, version: null })
    desk.tour.registry.push(release('run', '0.17.0'))
    desk.tour.init()
    expect(desk.storedProgress()).toMatchObject({ version: '0.18.0', known: ['run'] })
  })

  it('is not written again on init where nothing moved', () => {
    const desk = tourDesk({
      schema: 2,
      offerTours: true,
      tours: {},
      offer: false,
      version: '0.18.0',
      known: []
    })
    desk.tour.init()
    expect(desk.storedProgress()).toEqual({
      schema: 2,
      offerTours: true,
      tours: {},
      offer: false,
      version: '0.18.0',
      known: []
    })
  })

  it('goes for good once skipped, or once a comparison of one’s own is made', () => {
    const skipped = tourDesk()
    skipped.tour.skip()
    expect([skipped.tour.isOffering, skipped.storedProgress()]).toEqual([
      false,
      expect.objectContaining({ offer: false, tours: { core: 'skipped' } })
    ])
    const own = tourDesk()
    own.tour.noteOwnComparison()
    expect([own.tour.isOffering, own.storedProgress()]).toEqual([
      false,
      expect.objectContaining({ offer: false, tours: {} })
    ])
  })
})

describe('the core tour, running', () => {
  it('loads the sample pair into the start tab and moves on to Save', async () => {
    const desk = tourDesk()
    await desk.tour.loadSample()
    expect({ left: desk.comparison.left, right: desk.comparison.right }).toMatchObject({
      left: { name: 'config-v1.json', path: null },
      right: { name: 'config-v2.json' }
    })
    expect([desk.comparison.leftFormatHint(), desk.comparison.rightFormatHint()]).toEqual([
      null,
      null
    ])
    expect(desk.tabs.activeTab).toMatchObject({ sample: true })
    expect(desk.tour.sample).toMatchObject({ tabId: desk.tabs.activeId })
    expect(desk.tour.tourTabId).toBe(desk.tabs.activeId)
    expect(desk.tour.isOffering).toBe(false)
    expect([
      desk.tour.step?.id,
      desk.tour.stepNumber,
      desk.tour.stepCount,
      desk.tour.labelKey
    ]).toEqual(['save', 2, 3, 'onboarding.tryIt'])
  })

  it('opens a tab of its own for the sample where the one in front holds work', async () => {
    const desk = tourDesk()
    await desk.comparison.dropFiles(OWN_PAIR)
    const own = desk.tabs.activeId
    desk.tour.start('core')
    await desk.tour.loadSample()
    expect(desk.tabs.activeId).not.toBe(own)
    expect(desk.tabs.tabs.find((tab) => tab.id === own)?.sample).toBeFalsy()
  })

  it('does nothing where no pair comes back, or where its step waits for something else', async () => {
    const desk = tourDesk()
    desk.setDemoFiles([])
    await desk.tour.loadSample()
    expect([desk.tour.step?.id, desk.comparison.left]).toEqual(['drop', null])
    desk.setDemoFiles([
      { name: 'x', content: 'x' },
      { name: 'y', content: 'y' }
    ])
    desk.tour.start('snippets')
    await desk.tour.loadSample()
    expect([desk.tour.step?.id, desk.comparison.left]).toEqual(['new', null])
  })

  it('moves on only for the event its step waits for', async () => {
    const desk = tourDesk()
    await desk.tour.loadSample()
    desk.tour.advance('sample-found')
    desk.tour.noteTourTab('other', 'sample-opened')
    expect([desk.tour.step?.id, desk.tour.tourTabId]).toEqual(['save', desk.tabs.activeId])
    desk.tour.noteSampleSaved('entry-1')
    expect([desk.tour.step?.id, desk.tour.sampleEntryId]).toEqual(['find', 'entry-1'])
  })

  it('finishes on its last step with its closing card, and the offer goes', async () => {
    const desk = tourDesk()
    await desk.tour.loadSample()
    desk.tour.noteSampleSaved('entry-1')
    desk.tour.advance('sample-found')
    expect([desk.tour.isRunning, desk.tour.doneCard, desk.tour.step]).toEqual([false, 'core', null])
    expect(desk.storedProgress()).toMatchObject({ offer: false, tours: { core: 'done' } })
    desk.tour.dismissDone()
    expect(desk.tour.doneCard).toBeNull()
    desk.tour.advance('sample-found')
    expect(desk.tour.isRunning).toBe(false)
  })

  it('ends with Skip, which is kept', async () => {
    const desk = tourDesk()
    await desk.tour.loadSample()
    desk.tour.skip()
    expect([desk.tour.isRunning, desk.storedProgress()]).toEqual([
      false,
      expect.objectContaining({ tours: { core: 'skipped' } })
    ])
  })

  it('ends quietly on a comparison of one’s own at its first step, and not at a later one', async () => {
    const first = tourDesk()
    first.tour.start('core')
    first.tour.noteOwnComparison()
    expect(first.tour.isRunning).toBe(false)
    const later = tourDesk()
    await later.tour.loadSample()
    later.tour.noteOwnComparison()
    expect(later.tour.step?.id).toBe('save')
  })
})

const finishedCore = async (): Promise<TourDesk> => {
  const desk = tourDesk()
  await desk.tour.loadSample()
  desk.tour.noteSampleSaved('entry-1')
  desk.tour.advance('sample-found')
  return desk
}

describe('the tours after the core one', () => {
  it('starts Snippets from a chip on the closing card, which closes', async () => {
    const desk = await finishedCore()
    await desk.tour.startTour('snippets')
    expect([desk.tour.doneCard, desk.tour.running, desk.tour.isOffering]).toEqual([
      null,
      { id: 'snippets', index: 0, tabId: null },
      false
    ])
    expect([desk.ui.sidebarQuery, desk.ui.showSettingsDialog]).toEqual(['', false])
  })

  it('starts Diagrams on its two examples, put back where they were deleted', async () => {
    const desk = await finishedCore()
    await desk.tour.startTour('diagrams')
    expect(desk.tour.running?.id).toBe('diagrams')
    expect(Object.keys(desk.tour.examples ?? {})).toEqual(['example', 'v2'])
  })

  it('keeps a Snippets tour running past a comparison of one’s own, and fills its dates in while it runs', async () => {
    const desk = await finishedCore()
    expect(desk.ui.prefillFillDates).toBe(false)
    await desk.tour.startTour('snippets')
    desk.tour.noteOwnComparison()
    expect([desk.tour.running?.id, desk.ui.prefillFillDates]).toEqual(['snippets', true])
    desk.tour.skip()
    expect(desk.ui.prefillFillDates).toBe(false)
    await desk.tour.startTour('diagrams')
    expect(desk.ui.prefillFillDates).toBe(false)
  })

  it('leaves the offer of the core tour open when another tour ends', async () => {
    const desk = tourDesk()
    await desk.tour.startTour('snippets')
    desk.tour.skip()
    expect([desk.tour.isOffering, desk.storedProgress()?.offer]).toEqual([true, true])
  })

  it('fills the sample line into the tab the Snippets tour opened', async () => {
    const desk = await finishedCore()
    await desk.tour.startTour('snippets')
    const written = desk.mountTab('snip-tab')
    desk.tour.noteTourTab('snip-tab', 'snippet-opened')
    desk.tour.fillSample()
    expect([written, desk.tour.tourTabId]).toEqual([
      ['Deploying {{service}} to staging on {{today}}'],
      'snip-tab'
    ])
  })

  it('keeps the outcome under the tour that ran, and the snippet a step saved', async () => {
    const desk = await finishedCore()
    await desk.tour.startTour('snippets')
    desk.tour.advance('snippet-new')
    desk.tour.noteTourTab('snip-tab', 'snippet-opened')
    desk.tour.advance('snippet-blank')
    desk.tour.noteSnippetSaved('s9')
    expect([desk.tour.snippetId, desk.tour.stepNumber]).toEqual(['s9', 4])
    desk.tour.skip()
    expect(desk.storedProgress()?.tours).toEqual({ core: 'done', snippets: 'skipped' })
  })
})

describe('the tour, taken again', () => {
  it('closes Settings, shows the start screen and starts at the offer', async () => {
    const desk = tourDesk(DONE_CORE)
    desk.ui.showSettingsDialog = true
    await desk.comparison.dropFiles(OWN_PAIR)
    desk.tour.replay()
    expect([
      desk.ui.showSettingsDialog,
      desk.comparison.left,
      desk.tour.isOffering,
      desk.tour.step?.id
    ]).toEqual([false, null, true, 'drop'])
  })

  it('stays done where the replay is skipped', () => {
    const desk = tourDesk(DONE_CORE)
    desk.tour.replay()
    desk.tour.skip()
    expect(desk.storedProgress()?.tours).toEqual({ core: 'done' })
  })

  it('from the Tours page replays the core tour, and starts any other where it runs', async () => {
    const desk = tourDesk(DONE_CORE)
    await desk.comparison.dropFiles(OWN_PAIR)
    await desk.tour.take('core')
    expect([desk.tour.step?.id, desk.comparison.left]).toEqual(['drop', null])
    await desk.tour.take('snippets')
    expect(desk.tour.running).toMatchObject({ id: 'snippets', index: 0 })
  })

  it('writes the switch of the offer, off for anything but a plain no', () => {
    const desk = tourDesk()
    desk.tour.setOfferTours(false)
    expect(desk.storedProgress()?.offerTours).toBe(false)
    desk.tour.setOfferTours(0)
    expect(desk.storedProgress()?.offerTours).toBe(true)
  })
})

const EXISTING = { schema: 2, offerTours: true, tours: {}, offer: false, version: '0.16.0' }

const offeredDesk = (ids = ['run']): TourDesk => {
  const desk = tourDesk(EXISTING)
  desk.tour.init()
  desk.tour.registry.push(release('run', '0.17.0'), release('share', '0.18.0'))
  desk.tour.presentReleases(ids)
  return desk
}

describe('the release tours', () => {
  it('are those shipped since the version the profile was offeredDesk at', () => {
    const desk = tourDesk(EXISTING)
    desk.tour.init()
    desk.tour.registry.push(release('run', '0.17.0'), release('share', '0.18.0'))
    expect(desk.tour.pendingReleases).toEqual(['run', 'share'])
  })

  it('are all known to a fresh install, up to its version', () => {
    const desk = tourDesk()
    desk.tour.registry.push(release('run', '0.17.0'))
    desk.tour.init()
    expect([desk.tour.pendingReleases, desk.storedProgress()]).toEqual([
      [],
      expect.objectContaining({ version: '0.18.0', known: ['run'] })
    ])
  })

  it('are offered once: the card moves the version kept on', () => {
    const desk = offeredDesk()
    expect([
      desk.tour.releaseCard,
      desk.storedProgress()?.version,
      desk.tour.pendingReleases
    ]).toEqual([['run'], '0.18.0', []])
  })

  it('stay new after Later, and are known after the cross', () => {
    const later = offeredDesk()
    later.tour.laterReleases()
    expect([later.tour.releaseCard, later.tour.tourRows.releases[1]?.rows[0]]).toEqual([
      null,
      expect.objectContaining({ id: 'run', isNew: true })
    ])
    const crossed = offeredDesk()
    crossed.tour.dismissReleases()
    expect([
      crossed.tour.releaseCard,
      crossed.storedProgress()?.known,
      crossed.tour.tourRows.releases[1]?.rows[0]?.['isNew']
    ]).toEqual([null, ['run'], false])
  })

  it('start with Show me, and are kept done once finished', async () => {
    const desk = offeredDesk()
    await desk.tour.showReleaseTour()
    expect([
      desk.tour.releaseCard,
      desk.tour.running,
      desk.tour.stepCount,
      desk.tour.labelKey
    ]).toEqual([null, { id: 'run', index: 0, tabId: null }, 2, 'onboarding.snippets.label'])
    desk.tour.advance('fixture-one')
    desk.tour.advance('fixture-two')
    expect([desk.storedProgress()?.tours, desk.tour.doneCard]).toEqual([{ run: 'done' }, null])
  })

  it('open Settings at Tours from a card of several, and stay new', () => {
    const desk = offeredDesk(['run', 'share'])
    desk.tour.openReleaseTours()
    expect([desk.tour.releaseCard, desk.ui.showSettingsDialog, desk.ui.settingsTab]).toEqual([
      null,
      true,
      'tours'
    ])
    expect(
      desk.tour.tourRows.releases.flatMap((group) => group.rows.map((row) => row['isNew']))
    ).toEqual([true, true])
  })

  it('start nothing from an empty card', async () => {
    const desk = tourDesk(EXISTING)
    await desk.tour.showReleaseTour()
    expect(desk.tour.isRunning).toBe(false)
  })
})

describe('the daily tip', () => {
  it('comes due on a day the window comes to the front, and shows once the window is quiet', () => {
    const desk = tourDesk(EXISTING)
    desk.tour.noteFront('2026-12-13')
    expect([desk.tour.tipDue, desk.tour.tipQueue[0]]).toEqual(['2026-12-13', 'hash-scope-search'])
    desk.tour.presentTip()
    expect([
      desk.tour.tipCard,
      desk.tour.tipDue,
      desk.tour.tips.seen,
      desk.tour.tips.shownOn
    ]).toEqual(['hash-scope-search', null, ['hash-scope-search'], '2026-12-13'])
    desk.tour.noteFront('2026-12-13')
    expect(desk.tour.tipDue).toBeNull()
  })

  it('does not come due while a card is up, on a day one showed, or with tips off', () => {
    const desk = tourDesk(EXISTING)
    desk.tour.noteFront('2026-12-13')
    desk.tour.presentTip()
    desk.tour.noteFront('2026-12-14')
    expect(desk.tour.tipDue).toBeNull()
    desk.tour.closeTip()
    desk.tour.noteFront('2026-12-13')
    expect(desk.tour.tipDue).toBeNull()
    desk.tour.setShowTips(false)
    desk.tour.noteFront('2026-12-15')
    expect([desk.tour.tipDue, desk.storedProgress()?.tips]).toEqual([
      null,
      expect.objectContaining({ on: false })
    ])
  })

  it('clears what was waiting when tips are turned off, off for nothing but a plain no', () => {
    const desk = tourDesk(EXISTING)
    desk.tour.noteFront('2026-12-13')
    desk.tour.setShowTips(0)
    expect([desk.tour.tipDue, desk.tour.tips['on']]).toEqual(['2026-12-13', true])
    desk.tour.presentTip()
    desk.tour.setShowTips(false)
    expect([desk.tour.tipDue, desk.tour.tipCard, desk.tour.tips['on']]).toEqual([null, null, false])
  })

  it('is known with "Knew this", and comes back with the rest when brought back', () => {
    const desk = tourDesk(EXISTING)
    desk.tour.noteFront('2026-12-13')
    desk.tour.presentTip()
    desk.tour.knowTip()
    expect([desk.tour.tipCard, desk.tour.tips.known]).toEqual([null, ['hash-scope-search']])
    desk.tour.bringBackTips()
    expect([desk.tour.tips.known, desk.tour.tips.seen, desk.tour.tipQueue[0]]).toEqual([
      [],
      [],
      'hash-scope-search'
    ])
  })

  it('shows nothing where the queue is empty', () => {
    const desk = tourDesk({
      ...EXISTING,
      tips: {
        seen: [
          'hash-scope-search',
          'snippet-colour',
          'name-placeholders',
          'quick-look-tools',
          'mermaid-repair'
        ]
      }
    })
    desk.tour.noteFront('2026-12-13')
    expect(desk.tour.tipDue).toBeNull()
    desk.tour.presentTip()
    expect(desk.tour.tipCard).toBeNull()
  })

  it('lights its control with Show me, opening the panel it needs', () => {
    const desk = tourDesk(EXISTING)
    desk.tour.noteFront('2026-12-13')
    desk.tour.presentTip()
    desk.tour.showTip()
    expect([desk.tour.tipCard, desk.tour.tipShowMe]).toEqual([null, 'hash-scope-search'])
    desk.tour.endShowMe()
    expect(desk.tour.tipShowMe).toBeNull()
    desk.tour.tipShowMe = 'hash-scope-search'
    desk.tour.tipCard = 'quick-look-tools'
    desk.tour.showTip()
    expect([desk.tour.tipCard, desk.tour.tipShowMe]).toEqual([null, 'hash-scope-search'])
    expect([
      desk.tour.tipOf('mermaid-repair')?.['id'],
      desk.tour.tipOf('nope'),
      desk.tour.tourOf('core')?.['id']
    ]).toEqual(['mermaid-repair', null, 'core'])
  })
})
