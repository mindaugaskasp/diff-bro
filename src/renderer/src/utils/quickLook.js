import { isSecret } from '../../../Modules/Snippets/renderer'
import { matchScore } from '../../../Shared/Ui/matchScore'
import { NO_MATCH as NO_ROW_MATCH } from '../../../Shared/Ui/noMatch'
import { rankedMatches } from '../../../Shared/Ui/rankedMatches'

// Ranking and row construction for the quick look-up. The scoring bands mirror
// useSnippetFilters' text match so the two search surfaces agree on what a query
// finds.

/** @typedef {import('../types').QuickLookItem} QuickLookItem */

// The scoring is shared with every other search surface, so they agree on
// what a query finds.
export const NO_MATCH = NO_ROW_MATCH
export const scoreItem = matchScore
export const rank = rankedMatches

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

function shelfRows(o) {
  const pinned = o.snippets.filter((s) => s.favorite)
  const rest = o.snippets.filter((s) => !s.favorite)
  return [
    ...(pinned.length ? [label('pinned'), ...pinned] : []),
    ...(rest.length ? [label('recent'), ...rest] : []),
    ...shelfToolRows(o)
  ]
}

// Create is last, so the selection stays on the best match.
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
