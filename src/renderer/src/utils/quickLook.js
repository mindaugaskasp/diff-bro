import { isSecret } from './secretSnippet'

// Ranking and row construction for the quick look-up. The scoring bands mirror
// useSnippetFilters' text match so the two search surfaces agree on what a query
// finds.

/** @typedef {import('../types').QuickLookItem} QuickLookItem */

const norm = (s) =>
  String(s ?? '')
    .trim()
    .toLowerCase()

// Lower score = stronger match; NO_MATCH drops the item. An empty query scores
// every item 0, so the list returns in the caller's order untouched.
export const NO_MATCH = 99

/**
 * @param {string} query
 * @param {QuickLookItem} item
 * @returns {number} 0 (best) … 3, or NO_MATCH
 */
export function scoreItem(query, item) {
  const q = norm(query)
  if (!q) return 0
  const name = norm(item?.name)
  if (name.startsWith(q)) return 0
  if (name.includes(q)) return 1
  if ((item?.tags ?? []).some((t) => norm(t).includes(q))) return 2
  if (norm(item?.lang).includes(q)) return 3
  return NO_MATCH
}

/**
 * @param {string} query
 * @param {QuickLookItem[]} items
 * @returns {QuickLookItem[]} matches, best first; ties keep input order
 */
export function rank(query, items) {
  const scored = (items ?? [])
    .map((item, i) => ({ item, s: scoreItem(query, item), i }))
    .filter((x) => x.s < NO_MATCH)
  scored.sort((a, b) => a.s - b.s || a.i - b.i)
  return scored.map((x) => x.item)
}

const TOOLS_ID = '__tools__'
const CREATE_ID = '__create__'

/**
 * The snippet library as launcher rows, newest first. `languageOf` is passed in
 * because it lives in the store and utils/ may not reach one.
 * @param {object[]} entries
 * @param {(entry: object) => string} languageOf
 * @returns {QuickLookItem[]}
 */
export const snippetRows = (entries, languageOf) =>
  entries
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((e) => {
      const lang = languageOf(e)
      return {
        kind: 'snippet',
        id: e.id,
        name: e.name,
        tags: e.tags ?? [],
        secret: isSecret(e),
        // The launcher lists the same snippet, so it wears the same colour.
        color: e.color ?? null,
        favorite: !!e.favorite,
        // What is stored ('auto' or an explicit id) — an inline edit must save
        // this back, never the resolved value below.
        language: e.language,
        // Blank for plain text, so a search for "plain" does not match every one.
        lang: lang === 'plaintext' ? '' : lang
      }
    })

const RECENT_TOOL_ROWS = 3
const LABEL_KEYS = {
  pinned: 'quickLook.pinned',
  recent: 'quickLook.recent',
  tools: 'quickLook.toolsHeader'
}
const label = (id) => ({ kind: 'label', id, nameKey: LABEL_KEYS[id] })
const toolsHeader = (count, nameKey) => ({ kind: 'tools', id: TOOLS_ID, nameKey, count })

// Stored ids outlive the registry, and a tool can be listed once.
function recentToolRows(tools, recentIds) {
  const byId = new Map(tools.map((tool) => [tool.id, tool]))
  return [...new Set(recentIds ?? [])]
    .filter((id) => byId.has(id))
    .slice(0, RECENT_TOOL_ROWS)
    .map((id) => ({ ...byId.get(id), recent: true }))
}

function shelfToolRows({ matchedTools, toolsOpen, recentTools }) {
  if (!matchedTools.length) return []
  const recent = recentToolRows(matchedTools, recentTools)
  const nameKey = recent.length ? 'quickLook.allTools' : 'quickLook.toolsHeader'
  return [
    ...(recent.length ? [label('tools'), ...recent] : []),
    toolsHeader(matchedTools.length, nameKey),
    ...(toolsOpen ? matchedTools : [])
  ]
}

// Nothing typed: what is pinned, what is recent, then the tools reached for last.
function shelfRows(o) {
  const pinned = o.snippets.filter((s) => s.favorite)
  const rest = o.snippets.filter((s) => !s.favorite)
  return [
    ...(pinned.length ? [label('pinned'), ...pinned] : []),
    ...(rest.length ? [label('recent'), ...rest] : []),
    ...shelfToolRows(o)
  ]
}

// The create row is LAST: the selection should stay on the best match, and
// Cmd/Ctrl+N is the fast path from anywhere.
function searchRows(named, { matchedTools, snippets, toolsOpen }) {
  const tools = matchedTools.length
    ? [
        toolsHeader(matchedTools.length, 'quickLook.toolsHeader'),
        ...(toolsOpen ? matchedTools : [])
      ]
    : []
  return [...tools, ...rank(named, snippets), { kind: 'create', id: CREATE_ID, name: named }]
}

/**
 * Every row the launcher lists, in order. Typing ranks by match alone; a pin
 * earns no boost, so the best match is always the first row.
 * @param {{query: string, matchedTools: QuickLookItem[], snippets: QuickLookItem[], toolsOpen: boolean, recentTools?: string[]}} o
 * @returns {QuickLookItem[]}
 */
export function resultRows(o) {
  const named = String(o.query ?? '').trim()
  return named ? searchRows(named, o) : shelfRows(o)
}

/** @param {QuickLookItem|undefined} row */
export const isSelectableRow = (row) => !!row && row.kind !== 'label'

/**
 * Where the selection lands when asked for `from`: that row or the next that
 * can hold it, else the last one before it.
 * @param {QuickLookItem[]} rows
 * @param {number} from
 * @returns {number}
 */
export function selectableIndex(rows, from) {
  const after = rows.findIndex((row, i) => i >= from && isSelectableRow(row))
  if (after >= 0) return after
  return Math.max(0, rows.findLastIndex(isSelectableRow))
}
