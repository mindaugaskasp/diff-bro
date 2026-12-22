import { DIM, HOVER_STEP, SEPARATOR, TEXT } from './floors.ts'
import { closeSettingsDialog } from './pageSteps.ts'
import { leaveTour, showReleaseCard, showSaveStep, showToursPage, showTourOffer } from './tours.ts'
import type { Surface } from './Surface.ts'

const startSampleChips: Surface = {
  name: 'start-sample-chips',
  open: showTourOffer,
  close: async (page) => {
    await page.locator('.sample-offer').getByRole('button', { name: 'Skip' }).click()
    await page.locator('.sample-offer').waitFor({ state: 'detached' })
  },
  probes: {
    'step label': ['.sample-offer .so-label', TEXT],
    'offer title': ['.sample-offer .so-title', TEXT],
    'chip name': ['.sample-offer .so-chip', TEXT],
    'chip glyph': ['.sample-offer .so-chip svg', DIM],
    'chip keyline': ['.sample-offer .so-chip', SEPARATOR, 'border'],
    'load button': ['.sample-offer .btn:not(.btn-ghost)', TEXT],
    'load button, hovered': ['.sample-offer .btn:not(.btn-ghost)', TEXT, 'text', 'hover'],
    'skip button': ['.sample-offer .btn-ghost', TEXT]
  }
}

const coachMark: Surface = {
  name: 'coach-mark',
  open: showSaveStep,
  close: leaveTour,
  probes: {
    'step label': ['.coach-mark .cm-label', TEXT],
    title: ['.coach-mark .cm-title', TEXT],
    body: ['.coach-mark .cm-body', TEXT],
    'key chip': ['.coach-mark .ql-kbd', TEXT],
    skip: ['.coach-mark .btn-ghost', TEXT],
    keyline: ['.coach-mark', DIM, 'border']
  }
}

const targetRing: Surface = {
  name: 'target-ring',
  open: showSaveStep,
  close: leaveTour,
  probes: {
    ring: ['.target-ring', DIM, 'border'],
    halo: ['.target-ring', 1, 'shadow']
  }
}

const toursPage: Surface = {
  name: 'tours-page',
  open: showToursPage,
  close: closeSettingsDialog,
  probes: {
    heading: ['.tours-settings h4', TEXT],
    intro: ['.tours-settings .ts-intro', TEXT],
    'tour name': ['.tour-row .tr-name', TEXT],
    'tour line': ['.tour-row .tr-summary', TEXT],
    'glyph on its well': ['.tour-row .glyph-well', TEXT],
    done: ['.tour-row .tr-state', TEXT],
    'new badge': ['.tour-row .new-badge', TEXT],
    'sub-heading': ['.tours-settings h4:not(:first-child)', TEXT],
    'start button': ['.tour-row .btn', TEXT],
    'start face, hovered': ['.tour-row .btn', HOVER_STEP, 'step', 'hover'],
    'start label, hovered': ['.tour-row .btn', TEXT, 'text', 'hover'],
    'switch label': ['.tours-settings .setting-toggle span', TEXT]
  }
}

const releaseCard: Surface = {
  name: 'release-card',
  open: showReleaseCard,
  close: async (page) => {
    await page.locator('[data-release-card]').getByRole('button', { name: 'Later' }).click()
    await page.locator('[data-release-card]').waitFor({ state: 'detached' })
  },
  probes: {
    kicker: ['.release-card .rc-kicker', TEXT],
    sparkle: ['.release-card .rc-kicker .app-icon', DIM],
    title: ['.release-card .rc-title', TEXT],
    body: ['.release-card .rc-body', TEXT],
    later: ['.release-card .btn-ghost', TEXT],
    'show me': ['.release-card .btn-primary', TEXT],
    close: ['.release-card .btn-icon', DIM]
  }
}

export const TOUR_SURFACES: readonly Surface[] = [
  startSampleChips,
  coachMark,
  targetRing,
  toursPage,
  releaseCard
]
