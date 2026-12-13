import { tabContents } from '../../../../Modules/Tabs/renderer'
import { defineStore } from 'pinia'
import { useTabsStore } from '../../../../App/Renderer/useTabsStore'
import { useUiStore } from '../../stores/uiStore'
import { SAMPLE_LINE, TOURS } from './tourRegistry'
import { endedTours, isOfferOpen, pendingReleases, settledReleases, tourRows } from './tourPlan'
import { appVersion, readProgress, saveProgress } from './onboardingPersist'
import { openSample } from './tourSample'
import { prepareTour } from './tourPrep'
import { TIPS } from './tips'
import { prepareTip } from './tipPrep'
import {
  broughtBackTips,
  isTipDue,
  knewTip,
  localDay,
  presentedTips,
  tipQueue
} from './tipSchedule'

export const useOnboardingStore = defineStore('onboarding', {
  state: () => ({
    ...readProgress(),
    /** @type {import('../../types').Tour[]} */
    registry: [...TOURS],
    /** @type {string[]|null} the release tours the card is offering */
    releaseCard: null,
    /** @type {{ id: string, index: number, tabId: string|null }|null} */
    running: null,
    /** @type {{ tabId: string, files: { name: string, content: string }[] }|null} */
    sample: null,
    sampleEntryId: null,
    /** @type {{ example: string, v2: string }|null} */
    examples: null,
    snippetId: null,
    /** @type {string|null} the tour whose closing card is up */
    doneCard: null,
    /** @type {import('../../types').Tip[]} */
    tipRegistry: [...TIPS],
    /** @type {string|null} the day a tip came due, waiting for a quiet moment */
    tipDue: null,
    /** @type {string|null} */
    tipCard: null,
    /** @type {string|null} the tip whose control Show me is lighting */
    tipShowMe: null
  }),
  getters: {
    tourOf: (s) => (id) => s.registry.find((t) => t.id === id) ?? null,
    tour() {
      return this.running ? this.tourOf(this.running.id) : null
    },
    /** @returns {import('../../types').TourStep|null} */
    step() {
      return this.tour?.steps[this.running.index] ?? null
    },
    stepNumber: (s) => (s.running?.index ?? 0) + 1,
    stepCount() {
      return (this.tour ?? this.tourOf('core')).steps.length
    },
    labelKey() {
      return (this.tour ?? this.tourOf('core')).labelKey
    },
    tourTabId: (s) => s.running?.tabId ?? null,
    isRunning: (s) => !!s.running,
    isOffering: (s) =>
      s.running ? s.running.id === 'core' && s.running.index === 0 : isOfferOpen(s),
    pendingReleases: (s) => pendingReleases(s, s.registry, appVersion()),
    tourRows: (s) => tourRows(s, s.registry, appVersion()),
    tipOf: (s) => (id) => s.tipRegistry.find((t) => t.id === id) ?? null,
    tipQueue: (s) => tipQueue(s.tips, s.tipRegistry, appVersion())
  },
  actions: {
    init() {
      const settled = settledReleases(this, this.registry, appVersion())
      const moved = settled.version !== this.version || settled.known.length !== this.known.length
      Object.assign(this, settled)
      if (!this.current || moved) this.persist()
    },
    persist() {
      saveProgress(this)
      this.current = true
    },
    /** @param {string} id */
    start(id) {
      this.running = { id, index: 0, tabId: null }
      this.sample = null
      this.sampleEntryId = null
      this.examples = null
      this.snippetId = null
      this.doneCard = null
      useUiStore().prefillFillDates = id === 'snippets'
    },
    /** @param {string} id */
    async take(id) {
      if (id === 'core') this.replay()
      else await this.startTour(id)
    },
    replay() {
      useUiStore().showSettingsDialog = false
      useTabsStore().showStart()
      this.start('core')
    },
    /** @param {string} id  a tour that runs in the sidebar, like Snippets or Diagrams */
    async startTour(id) {
      this.doneCard = null
      const prepared = await prepareTour(id)
      if (!prepared) return
      this.start(id)
      this.examples = prepared.examples ?? null
    },
    async loadSample() {
      if (!this.running) this.start('core')
      if (this.step?.advanceOn !== 'sample-opened') return
      const sample = await openSample()
      if (!sample) return
      this.sample = sample
      this.noteTourTab(sample.tabId, 'sample-opened')
    },
    /** @param {string} event */
    advance(event) {
      if (!this.step || this.step.advanceOn !== event) return
      if (this.running.index < this.tour.steps.length - 1) this.running.index += 1
      else this.finish()
    },
    /** @param {string} tabId  the tab the next steps happen in */
    noteTourTab(tabId, event) {
      if (this.step?.advanceOn !== event) return
      this.running.tabId = tabId
      this.advance(event)
    },
    /** @param {string} entryId */
    noteSampleSaved(entryId) {
      this.sampleEntryId = entryId
      this.advance('sample-saved')
    },
    /** @param {string} id */
    noteSnippetSaved(id) {
      this.snippetId = id
      this.advance('snippet-saved')
    },
    fillSample() {
      if (this.tourTabId) tabContents.fill(this.tourTabId, SAMPLE_LINE)
    },
    skip() {
      this._end('skipped')
    },
    finish() {
      const card = this.tour?.doneCard ? this.running.id : null
      this._end('done')
      this.doneCard = card
    },
    _end(outcome) {
      this.tours = endedTours(this.tours, this.running?.id ?? 'core', outcome)
      if (!this.running || this.running.id === 'core') this.offer = false
      this.running = null
      useUiStore().prefillFillDates = false
      this.persist()
    },
    noteOwnComparison() {
      if (this.running?.id === 'core' && this.running.index === 0) this.skip()
      else if (this.running?.id !== 'core' && this.offer) {
        this.offer = false
        this.persist()
      }
    },
    dismissDone() {
      this.doneCard = null
    },
    setOfferTours(value) {
      this.offerTours = value !== false
      this.persist()
    },
    /** @param {string[]} ids */
    presentReleases(ids) {
      this.releaseCard = ids
      this.version = appVersion()
      this.persist()
    },
    laterReleases() {
      this.releaseCard = null
    },
    dismissReleases() {
      this.known = [...new Set([...this.known, ...(this.releaseCard ?? [])])]
      this.releaseCard = null
      this.persist()
    },
    async showReleaseTour() {
      const [id] = this.releaseCard ?? []
      this.releaseCard = null
      if (id) await this.take(id)
    },
    openReleaseTours() {
      this.releaseCard = null
      useUiStore().openSettings('tours')
    },
    today: () => localDay(new Date()),
    /** @param {string} day  the window came to the front on this local date */
    noteFront(day) {
      if (!this.tipCard && isTipDue(this.tips, day) && this.tipQueue.length) this.tipDue = day
    },
    presentTip() {
      const [id] = this.tipQueue
      if (id) this.tips = presentedTips(this.tips, id, this.tipDue)
      this.tipCard = id ?? null
      this.tipDue = null
      this.persist()
    },
    closeTip() {
      this.tipCard = null
    },
    knowTip() {
      this.tips = knewTip(this.tips, this.tipCard)
      this.tipCard = null
      this.persist()
    },
    setShowTips(value) {
      this.tips = { ...this.tips, on: value !== false }
      if (!this.tips.on) Object.assign(this, { tipCard: null, tipDue: null })
      this.persist()
    },
    bringBackTips() {
      this.tips = broughtBackTips(this.tips)
      this.persist()
    },
    showTip() {
      const tip = this.tipOf(this.tipCard)
      this.tipCard = null
      if (!tip?.show) return
      prepareTip(tip.show.prepare)
      this.tipShowMe = tip.id
    },
    endShowMe() {
      this.tipShowMe = null
    }
  }
})
