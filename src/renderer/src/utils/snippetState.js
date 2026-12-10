// The pure half of the snippet library: the tag registry's arithmetic, the
// fields derived from a snippet's plaintext, and the migration from the legacy
// categories shape. No Vue, no Pinia, no persistence — so the migration can be
// unit-tested against a literal, which is what it is.
import { detectSnippetLanguage } from './detectLanguage'
import { parseTemplateVars } from './templateVars'
import { validHistory } from './snippetHistory'

// aadSalt never changes, so tags stay free metadata and history boxes stay decryptable.
export { snippetAad as entryAad } from '../../../shared-legacy/entryAad'

// 20 colours, evenly spaced around the OKLCH hue wheel at one lightness and
// chroma, interleaved so two tags made in a row land on opposite sides.
// The previous set had 20 entries but only ~8 distinct hues (three greens within
// 3 deg, three reds within 2), which the ink normalisation in ui.css then made
// indistinguishable. A new tag takes the next unused colour, then cycles.
export const TAG_PALETTE = [
  '#e9687e',
  '#c18f00',
  '#18b46d',
  '#00a7d8',
  '#a87eeb',
  '#ea6c5a',
  '#aa9a00',
  '#00b292',
  '#299ff4',
  '#c075d7',
  '#e57431',
  '#8ca507',
  '#00afab',
  '#6594fa',
  '#d46ebd',
  '#d68200',
  '#62ae45',
  '#00abc0',
  '#8a89f7',
  '#e1699f'
]

// Per-entry tag cap (one slot is often the auto-added format tag).
export const MAX_TAGS = 20
export const TAGS_BEFORE_MORE = 3

export const isSameTagSet = (a, b) => a.length === b.length && a.every((t) => b.includes(t))

export const cleanTag = (name) =>
  String(name ?? '')
    .trim()
    .toLowerCase()
    .slice(0, 40)
    .replace(/[\s/]+$/, '')

// Next unused palette color; cycles once every color is taken.
export function nextColor(tags) {
  const used = new Set(Object.values(tags).map((t) => t.color))
  return (
    TAG_PALETTE.find((c) => !used.has(c)) ??
    TAG_PALETTE[Object.keys(tags).length % TAG_PALETTE.length]
  )
}

// Monotonic recency rank (higher = more recent), derived from stored ranks.
export function nextRank(tags) {
  const ranks = Object.values(tags).map((t) => t.rank)
  return (ranks.length ? Math.max(...ranks) : 0) + 1
}

export const dropTag = (entries, name) => {
  for (const e of entries ?? []) {
    const i = e.tags?.indexOf(name) ?? -1
    if (i > -1) e.tags.splice(i, 1)
  }
}

// The explicit language, else whatever detection found: 'auto' is a request to
// detect, not a language. Shared by languageOf, formatTagFor and add().
export const effectiveLanguage = (language, detected) =>
  language && language !== 'auto' ? language : detected

// The automatic format tag stays on the entry so search finds it, but it is no tag of the user's.
export const ownTags = (entry) =>
  (entry.tags ?? []).filter((tag) => tag !== effectiveLanguage(entry.language, entry.detected))

// Distinct {{variables}} in a claude prompt, stored as plaintext metadata so the
// sidebar row can flag "fillable on copy" without decrypting. Empty for every
// other language (where {{ }} is template code, not a fill placeholder).
export const promptVars = (effectiveLang, content) =>
  effectiveLang === 'claude' ? parseTemplateVars(content) : []

const defersToDetection = (entry) => !entry.language || entry.language === 'auto'

/**
 * The two fields derived from a snippet's plaintext, which is only in hand while
 * it is being decrypted. An auto snippet is RE-detected, not merely backfilled:
 * one saved before the detector could read its language kept that verdict until
 * somebody edited and re-saved it.
 * @param {import('../types').SnippetEntry} entry
 * @param {string} content
 * @returns {{ detected: string, vars: string[] }}
 */
export function derivedFrom(entry, content) {
  const detected =
    defersToDetection(entry) || entry.detected === undefined
      ? detectSnippetLanguage(content)
      : entry.detected
  // Both answer the same question, so a re-detection that moves one must move
  // the other — `vars` only ever meant anything for `claude`.
  const settled = entry.vars !== undefined && detected === entry.detected
  return {
    detected,
    vars: settled ? entry.vars : promptVars(effectiveLanguage(entry.language, detected), content)
  }
}

const isTagShape = (parsed) =>
  !!parsed && !!parsed.tags && Array.isArray(parsed.entries) && !parsed.categories

// Coerce name/tags so partial or hand-edited data can't throw the sidebar's unguarded field
// access (not in the AAD, so decryption is unaffected). `untitled` is passed in
// rather than translated here: utils never calls t().
const entryName = (e, untitled) =>
  typeof e?.name === 'string' ? e.name : String(e?.name ?? untitled)
const entryTags = (e) => (Array.isArray(e?.tags) ? e.tags.filter((t) => typeof t === 'string') : [])

function normalizeEntry(e, untitled) {
  return {
    ...e,
    updatedAt: Number.isFinite(e?.updatedAt) ? e.updatedAt : e?.createdAt,
    name: entryName(e, untitled),
    // Only a real `true` masks: a hand-edited store must not be able to unmask a
    // secret with a missing field, nor mask one with a stray truthy value.
    secret: e?.secret === true,
    tags: entryTags(e),
    history: validHistory(e?.history)
  }
}

/**
 * The library in today's shape; anything else reads as empty.
 * @param {object|null} parsed  the parsed store file, or null
 * @param {string} untitled     already-translated fallback name
 */
export function readLibrary(parsed, untitled) {
  if (!isTagShape(parsed)) return { tags: {}, entries: [] }
  return {
    tags: typeof parsed.tags === 'object' && parsed.tags ? parsed.tags : {},
    entries: parsed.entries.map((e) => normalizeEntry(e, untitled))
  }
}

/**
 * @param {{ isNew: boolean, editing: boolean }} doc
 * @returns {string} the document's title key
 */
export function docTitleKey({ isNew, editing }) {
  if (isNew) return 'snippetEditorDialog.newSnippetTitle'
  return editing ? 'snippetEditorDialog.editSnippet' : 'snippetEditorDialog.snippet'
}
