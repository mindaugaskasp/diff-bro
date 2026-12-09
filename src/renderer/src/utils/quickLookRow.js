import { rowKind } from './rowKind'
import { TAGS_BEFORE_MORE } from './snippetState'

// Tooling the launcher lacks: a diagram's viewer, a prompt's fill dialog. A
// secret is refused because its contents must never render where they can be read.
const MAIN_WINDOW_LANGUAGES = new Set(['mermaid', 'claude'])

/** @typedef {import('../types').QuickLookItem} QuickLookItem */

/**
 * @param {QuickLookItem|null|undefined} item
 * @returns {boolean} whether Enter opens it in the launcher's own editor sheet
 */
export const isInlineEditable = (item) =>
  item?.kind === 'snippet' && !item.secret && !MAIN_WINDOW_LANGUAGES.has(item.lang)

/**
 * The tags a row shows as dots: its own, without the format tag its icon already says.
 * @param {QuickLookItem} item
 * @returns {string[]}
 */
export const dotTags = (item) =>
  (item.tags ?? []).filter((tag) => tag !== item.lang).slice(0, TAGS_BEFORE_MORE)

const mark = (icon, hue = null, bare = false) => ({ icon, hue, bare })
const MARKS = {
  snippet: (item) => mark(rowKind(item.lang).icon, 'snippet'),
  tools: (_item, toolsOpen) => mark(toolsOpen ? 'chevron-down' : 'chevron-right', null, true),
  create: () => mark('plus')
}

/**
 * What a result row leads with.
 * @param {QuickLookItem} item
 * @param {boolean} [toolsOpen]
 * @returns {{ icon: string, hue: string|null, bare: boolean }}
 */
export const rowMark = (item, toolsOpen = false) =>
  (MARKS[item.kind] ?? (() => mark(item.icon)))(item, toolsOpen)

const EDIT = 'quickLookResults.enter.edit'
const OPEN = 'quickLookResults.enter.open'
const ENTER = {
  snippet: (item) => (isInlineEditable(item) ? EDIT : OPEN),
  command: () => OPEN,
  create: () => 'quickLookResults.enter.create',
  tools: (_item, toolsOpen) =>
    toolsOpen ? 'quickLookResults.enter.hide' : 'quickLookResults.enter.show'
}

/**
 * @param {QuickLookItem|null|undefined} item
 * @param {boolean} [toolsOpen]
 * @returns {string|null} catalogue key for what Enter does on this row
 */
export const enterHintKey = (item, toolsOpen = false) =>
  ENTER[item?.kind]?.(item, toolsOpen) ?? null
