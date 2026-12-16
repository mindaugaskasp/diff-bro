import { DIM, TEXT } from './floors.ts'
import { leaveFollowOnTour, showBlankStep, showDropZone } from './followOnTours.ts'
import { finishCoreTour, leaveTour, putTipsAway, showDailyTip, showTipShowMe } from './tours.ts'
import type { Surface } from './Surface.ts'

const dailyTip: Surface = {
  name: 'daily-tip',
  open: showDailyTip,
  close: async (page) => {
    await page.locator('.daily-tip').getByRole('button', { name: 'Close' }).click()
    await page.locator('.daily-tip').waitFor({ state: 'detached' })
    await putTipsAway(page)
  },
  probes: {
    kicker: ['.daily-tip .dt-kicker', TEXT],
    bulb: ['.daily-tip .dt-kicker .app-icon', DIM],
    title: ['.daily-tip .dt-title', TEXT],
    body: ['.daily-tip .tip-body', TEXT],
    'key chip': ['.daily-tip .tip-body .ql-kbd', TEXT],
    'off link': ['.daily-tip .dt-off', TEXT],
    'off link, hovered': ['.daily-tip .dt-off', TEXT, 'text', 'hover'],
    knew: ['.daily-tip .btn-ghost', TEXT],
    'show me': ['.daily-tip .btn-primary', TEXT],
    close: ['.daily-tip .btn-icon', DIM]
  }
}

const tipShowMe: Surface = {
  name: 'tip-show-me',
  open: showTipShowMe,
  close: async (page) => {
    await page.evaluate(() => globalThis.dispatchEvent(new Event('pointerdown')))
    await page.locator('.tip-note').waitFor({ state: 'detached' })
    await putTipsAway(page)
  },
  probes: {
    note: ['.tip-note .tn-text', TEXT],
    keyline: ['.tip-note', DIM, 'border'],
    ring: ['.target-ring', DIM, 'border']
  }
}

const tourDoneCard: Surface = {
  name: 'tour-done-card',
  open: finishCoreTour,
  close: async (page) => {
    await page.locator('.tour-done').getByRole('button', { name: 'Close' }).click()
    await page.locator('.usb-top input[type="search"]').fill('')
    await leaveTour(page)
  },
  probes: {
    title: ['.tour-done .td-title', TEXT],
    line: ['.tour-done .td-body', TEXT],
    'where line': ['.tour-done .td-foot', TEXT],
    'tour chip': ['.tour-done .td-next .btn', TEXT],
    'tour chip, hovered': ['.tour-done .td-next .btn', TEXT, 'text', 'hover'],
    close: ['.tour-done .btn-icon', DIM]
  }
}

const snippetsCoachMark: Surface = {
  name: 'snippets-coach-mark',
  open: showBlankStep,
  close: leaveFollowOnTour,
  probes: {
    'step label': ['.coach-mark .cm-label', TEXT],
    title: ['.coach-mark .cm-title', TEXT],
    body: ['.coach-mark .cm-body', TEXT],
    'blank chip': ['.coach-mark .cm-token', TEXT],
    'sample link': ['.coach-mark .cm-link', TEXT],
    'sample link, hovered': ['.coach-mark .cm-link', TEXT, 'text', 'hover'],
    keyline: ['.coach-mark', DIM, 'border']
  }
}

const tourDropZone: Surface = {
  name: 'tour-drop-zone',
  open: showDropZone,
  close: leaveFollowOnTour,
  probes: {
    zone: ['.target-ring.zone', DIM, 'border'],
    'row ring': ['.target-ring:not(.zone)', DIM, 'border'],
    title: ['.coach-mark .cm-title', TEXT],
    'snippet name': ['.coach-mark .cm-name', TEXT],
    body: ['.coach-mark .cm-body', TEXT]
  }
}

export const TIP_SURFACES: readonly Surface[] = [
  dailyTip,
  tipShowMe,
  tourDoneCard,
  snippetsCoachMark,
  tourDropZone
]
