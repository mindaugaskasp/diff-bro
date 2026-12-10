// The shapes that cross a boundary in the renderer — component props, composable
// returns, IPC results. JSDoc rather than TypeScript: no build step, no new
// dependency, and editors still complete and check the fields.
//
// A prop typed `Object` documents nothing, so anything shared between files
// gets a typedef here and a `@type {import('../types').X}` on the prop.

/**
 * A file loaded into one side of the comparison. Text files carry `content`;
 * spreadsheets (parsed in the main process) carry `kind:'spreadsheet'` + `sheets`
 * instead — the adapter registry keys off that (see adapters/).
 * @typedef {object} LoadedFile
 * @property {string} path      absolute path it was read from
 * @property {string} name      basename, shown in the pane label
 * @property {string} [content] decoded text (text files; absent for spreadsheets)
 * @property {'spreadsheet'} [kind]  non-text format, set by main
 * @property {SheetGrid[]} [sheets]  parsed worksheets when kind === 'spreadsheet'
 * @property {string} [encoding]
 * @property {number} [size]    bytes on disk
 * @property {boolean} [edited] the app rewrote this copy (Format), so it is no
 *   longer the file on disk — see diffStore._reloadSlot
 * @property {string} [diskContent] what was read before that rewrite, the
 *   baseline the on-focus refresh measures a disk change against
 */

/**
 * One worksheet from a spreadsheet: a dense grid of cell values, plus whatever
 * sparse extras its cells carry. Delimited text (csvAdapter) produces the same
 * shape with no extras.
 * @typedef {object} SheetGrid
 * @property {string} name
 * @property {Array<Array<string|number|boolean|null>>} rows
 * @property {boolean} [hidden]        the workbook hides this sheet
 * @property {number[]} [hiddenRows]   0-based indices of hidden rows
 * @property {Array<[number, number, CellMeta]>} [cells]  sparse [row, col, meta]
 * @property {boolean} [truncated]     the row cap was hit before the end
 */

/**
 * One column of the grid's display order. `left`/`right` index into that side's
 * own rows; null means the column is absent there and renders as a ghost.
 * @typedef {object} AlignedColumn
 * @property {number|null} left
 * @property {number|null} right
 * @property {string} name  the header label, or '' where the pairing was positional
 */

/**
 * What one cell carries beyond its value. Absent fields mean "nothing to say".
 * @typedef {object} CellMeta
 * @property {string} [f]  formula in A1 notation, without the leading `=`
 * @property {string} [n]  the same formula in R1C1, so position stops mattering
 * @property {string} [d]  what its number format asks to be shown instead
 * @property {true} [e]    the cell holds an error value (#REF!, #DIV/0! …)
 * @property {true} [dt]   the value is a date serial, so no tolerance may touch it
 */

/**
 * What main reports when it opens a streamed comparison: the alignment, the
 * counts, and whether either side outran the index's line cap. `runs` is the
 * flat quintuple encoding from src/main/hashDiff.js.
 * @typedef {object} StreamSummary
 * @property {string} token        handle for the windowed line reads
 * @property {Int32Array} runs
 * @property {number} additions
 * @property {number} deletions
 * @property {boolean} approximate the files differ too widely to align exactly
 * @property {number} leftLines
 * @property {number} rightLines
 * @property {boolean} truncated   the line cap was hit before the end of a file
 * @property {number} maxLines
 */

/**
 * One display row of a streamed comparison (see utils/streamRows.js). A line is
 * null where that side has no counterpart on this row.
 * @typedef {object} StreamRow
 * @property {'same'|'chg'|'del'|'ins'} status
 * @property {number|null} leftLine   0-based
 * @property {number|null} rightLine
 */

/**
 * The comparable produced by textAdapter.
 * @typedef {object} TextComparable
 * @property {'text'} kind
 * @property {string} text
 * @property {string} language  Monaco language id
 */

/**
 * The comparable produced by xlsxAdapter for the (upcoming) grid viewer.
 * @typedef {object} SpreadsheetComparable
 * @property {'spreadsheet'} kind
 * @property {SheetGrid[]} sheets
 */

/**
 * A whole comparison, detached from the store: what a saved diff decrypts to,
 * what a tab holds while it is not on screen, and what the session restores.
 * @typedef {object} DiffSnapshot
 * @property {'files'|'paste'} mode
 * @property {LoadedFile|null} left
 * @property {LoadedFile|null} right
 * @property {string} pasteLeft
 * @property {string} pasteRight
 * @property {LoadedFile|null} pasteLeftFile   a file dropped on a paste side
 * @property {LoadedFile|null} pasteRightFile
 * @property {string} pasteLeftName   what to call the pasted side ('' = placeholder)
 * @property {string} pasteRightName
 * @property {boolean} renderSideBySide
 * @property {boolean} ignoreTrimWhitespace
 */

/**
 * A saved diff, as stored in the vault (content encrypted at rest).
 * @typedef {object} VaultEntry
 * @property {string} id
 * @property {string} name
 * @property {number} createdAt   epoch ms
 * @property {number} expiresAt   epoch ms; purged on tick() once passed
 * @property {string|null} from   sender's label when shared in, else null
 * @property {string} categoryId
 * @property {string|null} [format]  compared files' format id (json, yaml, …), for the row's type icon
 * @property {boolean} favorite
 * @property {string} iv          base64 GCM nonce
 * @property {string} data        base64 ciphertext
 */

/**
 * A snippet, as stored in the snippet library (content encrypted at rest).
 * @typedef {object} SnippetEntry
 * @property {string} id
 * @property {string} aadSalt      immutable; binds the ciphertext to this entry
 * @property {string} name
 * @property {number} createdAt    epoch ms; immutable — it is inside the AAD
 * @property {number} updatedAt    epoch ms of the last edit; plain metadata,
 *                                 NOT in the AAD, so touching it never re-encrypts
 * @property {string} language     'auto', or an explicit Monaco language id
 * @property {string} [detected]   language detected from the content on save
 * @property {string[]} [vars]     {{placeholders}} in a claude prompt, for the fill-on-copy cue
 * @property {boolean} favorite
 * @property {string[]} tags       up to MAX_TAGS names; empty means Default
 * @property {string} iv
 * @property {string} data
 * @property {{ savedAt: number, iv: string, data: string }[]} [history]  superseded
 *                                 boxes under the same AAD, oldest first, capped
 */

/**
 * One chip in the snippets tag filter bar.
 * @typedef {object} TagChip
 * @property {string} name          tag name, or the DEFAULT_TAG sentinel
 * @property {string} label         what the chip reads
 * @property {string|null} color    null for the Default catch-all
 * @property {number} count         snippets carrying it
 */

/**
 * One section of the tag tree (see utils/tagTree).
 * @typedef {object} TagNode
 * @property {string} path     the tag as written, `a/b/c`
 * @property {string} label    its last part
 * @property {object[]} items  what carries exactly this tag
 * @property {number} count    everything inside it, each once
 * @property {TagNode[]} children
 */

/**
 * A snippet or saved diff normalized into one searchable shape for the quick
 * look-up (see utils/quickLook and composables/useQuickLook).
 * @typedef {object} QuickLookItem
 * @property {'snippet'|'diff'|'command'|'tools'|'create'|'label'} kind
 * @property {string} id
 * @property {string} [name]
 * @property {string} [nameKey]             catalogue key, for a row utils/ cannot translate
 * @property {string[]} [tags]
 * @property {string} [lang]                resolved language id ('' for plain)
 * @property {boolean} [favorite]           a pinned snippet, listed first on the shelf
 * @property {boolean} [recent]             a tool listed by name above All tools
 * @property {number} [count]               how many tools the header opens
 */

/**
 * A remembered dialog panel size in px (see BaseDialog's resizable dialogs).
 * @typedef {object} DialogSize
 * @property {number} width
 * @property {number} height
 */

/**
 * An inline node in a parsed Jira/Confluence document (see utils/jiraRender).
 * @typedef {object} JiraInlineNode
 * @property {'text'|'strong'|'em'|'ins'|'del'|'code'|'link'} type
 * @property {string} [value]              text / inline-code / (unused) content
 * @property {JiraInlineNode[]} [inlines]  children for emphasis nodes
 * @property {string} [label]              link text
 * @property {string} [href]               link target
 */

/**
 * A block node in a parsed Jira/Confluence document (see utils/jiraRender).
 * @typedef {object} JiraBlock
 * @property {'heading'|'paragraph'|'list'|'quote'|'code'} type
 * @property {number} [level]              heading level 1–6
 * @property {JiraInlineNode[]} [inlines]  heading text
 * @property {JiraInlineNode[][]} [lines]  paragraph lines, each a run of inlines
 * @property {boolean} [ordered]           numbered vs bulleted list
 * @property {{depth: number, inlines: JiraInlineNode[]}[]} [items]  list items
 * @property {JiraBlock[]} [children]      quote body blocks
 * @property {string} [code]               code-block text
 */

/**
 * A formatting-toolbar button (see jiraMarkup / markdownMarkup, FormatToolbar).
 * @typedef {object} MarkupAction
 * @property {string} id        action id passed to the language's apply*Action
 * @property {string} labelKey     tooltip / aria-label
 * @property {string} [icon]    AppIcon name (icon buttons)
 * @property {string} [text]    short label instead of an icon (e.g. "H1")
 */

/**
 * The tag-chips field's public surface (see useTagInput).
 * @typedef {object} TagField
 * @property {string[]} tags
 * @property {string} input
 * @property {string} tooDeep        the deepest a refused four-level tag could be, or ''
 * @property {HTMLInputElement|null} inputEl
 * @property {boolean} canAddMore
 * @property {string[]} suggestions
 * @property {(t: string) => string} colorFor
 * @property {(raw: string) => void} add
 * @property {(t: string) => void} remove
 * @property {(e: KeyboardEvent) => void} onKey
 * @property {() => void} onBlur
 * @property {() => Record<string, string>} newColors
 */

/**
 * What a validator reports about a piece of text.
 * @typedef {object} ValidationResult
 * @property {boolean} valid
 * @property {string} [error]
 * @property {number} [line]    1-based, when the parser could locate it
 * @property {number} [column]
 */

/**
 * A viewport-space rectangle in CSS pixels (the Mermaid viewer panel).
 * @typedef {object} Rect
 * @property {number} left
 * @property {number} top
 * @property {number} width
 * @property {number} height
 */

/**
 * A rectangle of the renderer's page, in CSS pixels, handed to main so it can
 * screenshot that region (see utils/captureTarget.js).
 * @typedef {object} CaptureRect
 * @property {number} x
 * @property {number} y
 * @property {number} width
 * @property {number} height
 */

/**
 * A snippet on the capture stage while its picture is taken (SnippetShot.vue).
 * @typedef {object} SnippetShot
 * @property {string} name
 * @property {string} lang    snippet language id; `mermaid` stages a diagram
 * @property {string} code
 * @property {boolean} ready  the stage has painted — the shutter waits on this
 * @property {boolean} failed the diagram would not render; no picture is taken
 */

/**
 * A diff screenshot main is holding, as previewed by DiffImageDialog.
 * @typedef {object} DiffImageCapture
 * @property {string} dataUrl  PNG data URL, for the preview only
 * @property {number} width    device pixels
 * @property {number} height
 * @property {boolean} [truncated]  the diff outran the export's height ceiling
 */

/**
 * One row of the tab context menu. A separator carries only `sep`; every other
 * item is always present and answers `enabled` instead of being dropped, so the
 * menu's shape does not change with the tab it was opened on.
 * @typedef {object} TabMenuItem
 * @property {import('./utils/tabMenu').TabMenuAction} [action]
 * @property {string} [label]
 * @property {boolean} [enabled]
 * @property {true} [sep]
 */

/**
 * A peer we can seal a diff for, as `share:listTrusted` projects it. Key
 * MATERIAL never crosses the boundary — only the fingerprint that identifies it.
 * The email is a local delivery hint typed by the owner of this machine; it
 * never travels in a `.diffbrokey`, so it is never attacker-supplied on import.
 * @typedef {object} TrustedKey
 * @property {string} fingerprint
 * @property {string} label          the display name the user gave this key
 * @property {string|null} [email]   null when none is set
 */

/**
 * One step of a tour: it rings `target` and moves on when `advanceOn` fires.
 * @typedef {object} TourStep
 * @property {string} id
 * @property {string} advanceOn     the event that completes it
 * @property {string} target        a `[data-tour="…"]` or `[data-snippet-id="{example}"]` selector
 * @property {string[]} [also]      more controls ringed beside the target
 * @property {'bottom'|'right'|'inside'|'zone'} [side]  where the coach mark sits
 * @property {boolean} [inline]     drawn by its own surface, not as a coach mark
 * @property {boolean} [onTab]      shown only while the tour's tab is on screen; closing it skips
 * @property {boolean} [ring]       false draws no ring around the target
 * @property {boolean} [zone]       the target is a drop zone, outlined dashed
 * @property {string[]} [tokens]    blanks the body shows as `{{token}}` chips
 * @property {string} [actionKey]   a link under the body
 * @property {string} [nameKey]     a name the body shows in bold
 * @property {{ target: string, side?: string, titleKey: string, bodyKey: string }} [alt]
 *   where the mark moves, with other copy, while that target is on screen
 * @property {string} titleKey
 * @property {string} [bodyKey]
 */

/**
 * @typedef {object} Tour
 * @property {string} id
 * @property {string} introducedIn  the release that shipped it
 * @property {boolean} [release]   a release's own tour, offered once after an update
 * @property {string} labelKey      "Try it · 1 of 3"
 * @property {string} nameKey       its name on the Tours page and on a chip that starts it
 * @property {string} summaryKey    its one line on the Tours page and the release card
 * @property {'diff'|'snippet'|'inspect'} hue
 * @property {string} icon          an `icons.js` name
 * @property {{ titleKey: string, bodyKey?: string, footKey?: string, next?: string[] }} [doneCard]
 * @property {TourStep[]} steps
 */

/**
 * What `onboarding.json` holds, less its schema.
 * @typedef {object} OnboardingState
 * @property {boolean} offerTours   the card after an update
 * @property {Record<string, 'done'|'skipped'>} tours
 * @property {boolean} offer        the core tour's inline offer on a fresh install
 * @property {string|null} version  the version the user was last offered release tours at
 * @property {string[]} known       release tours closed with ×, or there before the install
 * @property {TipState} tips
 */

/**
 * @typedef {object} TipState
 * @property {boolean} on
 * @property {string[]} known          tips closed with Knew this already
 * @property {string[]} seen           tips already shown
 * @property {string|null} shownOn     the local date a tip last showed
 * @property {string|null} since       the day a fresh install began
 */

/**
 * One daily tip. Show me rings `target`, after `prepare` opens what it needs.
 * @typedef {object} Tip
 * @property {string} id
 * @property {boolean} [release]       a release's own tip, first in line while that release runs
 * @property {string} [introducedIn]
 * @property {string} titleKey
 * @property {string} bodyKey
 * @property {string[]} [tokens]       blanks the body shows as `{{token}}` chips
 * @property {{ target: string, noteKey: string, prepare?: 'search'|'snippets', side?: string }} [show]
 */

/**
 * @typedef {object} TourRow
 * @property {string} id
 * @property {string} nameKey
 * @property {string} summaryKey
 * @property {string} hue
 * @property {string} icon
 * @property {number} steps
 * @property {boolean} done
 * @property {boolean} isNew
 */

/**
 * @typedef {object} TourRows
 * @property {TourRow[]} tours
 * @property {{ version: string, rows: TourRow[] }[]} releases  newest first
 */

/**
 * A measured box on screen, in viewport pixels.
 * @typedef {object} ScreenRect
 * @property {number} x
 * @property {number} y
 * @property {number} w
 * @property {number} h
 */

/**
 * A registry tool as the sidebar section draws it — `utils/tools.js` `Tool`
 * plus the pin state `toolRows` resolves for that row.
 * @typedef {object} ToolRow
 * @property {string} id
 * @property {string} name
 * @property {string} icon      an ICONS key (src/Shared/Ui/Icons/icons.ts)
 * @property {string} kind      one-word action, shown as the row's trailing meta
 * @property {string} action    menu action that opens it
 * @property {boolean} pinned   heads the list, and marks itself
 */

/**
 * The slice of comparison state the toolbar's document actions read — a plain
 * snapshot, never the store, so `utils/toolbarActions.js` stays pure.
 * @typedef {object} ToolbarState
 * @property {boolean} isStreamed      too large to save, share or copy
 * @property {boolean} hasUnsavedWork
 * @property {boolean} canSave
 * @property {boolean} ready
 * @property {string}  comparableKind  'text' | 'diagram' | 'spreadsheet' | …
 * @property {boolean} isSavedDiff     a vault-backed tab: no paste toggle, no clear
 * @property {boolean} isPaste         paste mode rather than file mode
 * @property {boolean} canExportImage
 * @property {boolean} isSpreadsheet
 */

/**
 * One document action, drawn both inline and in the overflow menu.
 * @typedef {object} ToolbarAction
 * @property {string}  id        also the `utils/commands.js` id it runs
 * @property {string}  labelKey
 * @property {string}  tipKey
 * @property {string}  [icon]    an ICONS key; absent means a labelled button
 * @property {boolean} disabled
 * @property {boolean} pinned    never folds into the overflow menu
 */

/**
 * What one sidebar section hands `useNewRowMarker` so it can reveal and retire
 * the row that was just created.
 * @typedef {object} NewRowMarkerOptions
 * @property {() => string|null} markedId      the store's `lastCreatedId`
 * @property {(id: string) => 'visible'|'filtered'|'elsewhere'} locate
 *   'elsewhere' means another section owns the row — the one place two panels
 *   watching the same store key are stopped from fighting over it
 * @property {() => void} retire               clears the store key
 * @property {(id: string) => void} [onHidden] the row exists but a filter excludes it
 * @property {() => void} [open]               expand a collapsed section
 */

/**
 * One row of the merge-conflicts list, as main hands it over. It carries NO
 * path: a row is acted on by its index into the list main built.
 * @typedef {object} ConflictRowData
 * @property {string} name   the file's own name
 * @property {string} dir    repo-relative directory, empty at the root
 * @property {number} tally  conflict regions still in the working copy
 * @property {'open'|'done'|'blocked'} state
 *   'blocked' is binary, oversized, unreadable or marker-free — answerable
 *   whole-file from the index, never opened as text
 */

export {}

/**
 * One Claude app as Settings ▸ Integrations shows it; computed in main from its own config file.
 * @typedef {object} ClaudeAppState
 * @property {boolean} available  installed on this computer
 * @property {'absent'|'current'|'stale'|'unknown'} status  whether its config launches this app
 */

/**
 * The lines a press on the run gutter runs, 1-based and inclusive.
 * @typedef {object} LineRange
 * @property {number} firstLine
 * @property {number} lastLine
 */

/**
 * Where the run-a-line button sits: on the hovered line's number, in viewport px.
 * @typedef {object} RunGutterSpot
 * @property {number} line   the line pressed
 * @property {number} firstLine
 * @property {number} lastLine  the last line a press runs
 * @property {number} top
 * @property {number} left
 * @property {number} width
 * @property {number} height  the editor's line height, so the button fills the number's box
 */

/**
 * One language as main reports it to the renderer.
 * @typedef {object} LanguageStatus
 * @property {boolean} enabled
 * @property {string|null} path     the program the user picked
 * @property {string|null} version  what it answered to --version
 * @property {number} stopAfterMinutes  0 is no limit
 * @property {{ path: string, version: string }[]} candidates  what main found, newest first
 */

/**
 * One tab's run, from Run until its pane is closed.
 * @typedef {object} RunState
 * @property {string|null} runId  null until main has answered
 * @property {'running'|'finished'|'failed'|'stopped'} state
 * @property {string} language
 * @property {{ stream: 'out'|'err', text: string }[]} blocks
 * @property {string|null} version
 * @property {number|null} stopAfterMinutes  how long main lets it go on, 0 for no limit
 * @property {number|null} line      the gutter line pressed, null for the whole snippet
 * @property {number|null} firstLine  the first line that ran, null for the whole snippet
 * @property {number|null} lastLine  the last line that ran, null for the whole snippet
 * @property {boolean} [stopAsked]   Stop came before main answered
 * @property {string} [reason]       why it ended: exit, stopped, timeout, output-limit, spawn-error
 * @property {number|null} [code]    the exit code
 * @property {number} [ms]           how long it ran
 */

/**
 * One snippet tab's handle on running, from useSnippetRun.
 * @typedef {object} SnippetRun
 * @property {import('vue').ComputedRef<boolean>} canRun     its language is enabled
 * @property {import('vue').ComputedRef<boolean>} isSecret
 * @property {import('vue').ComputedRef<boolean>} hasCode
 * @property {import('vue').ComputedRef<boolean>} isRunning
 * @property {import('vue').ComputedRef<Set<number>>} runnableLines  lines that get a play button
 * @property {(line: number) => LineRange|null} lineRangeFor
 * @property {() => void} start
 * @property {(line: number) => void} startLine
 * @property {() => void} runAgain  the way it ran last: whole, or up to the same line
 * @property {() => void} stop
 * @property {{ spot: import('vue').Ref<RunGutterSpot|null>, press: () => void, enter: () => void, leave: () => void }} gutter
 */

/**
 * A Settings page, as the nav lists it.
 * @typedef {object} SettingsPage
 * @property {string} id
 * @property {string} labelKey
 * @property {boolean} [windowsOnly]
 */

/**
 * A collapsible group of Settings pages.
 * @typedef {object} SettingsGroup
 * @property {string} id
 * @property {string} labelKey
 * @property {SettingsPage[]} pages
 */

/**
 * Which Settings page is shown, and which group is unfolded (null when all are folded).
 * @typedef {object} SettingsNavState
 * @property {string} page
 * @property {string|null} open
 */

/**
 * Something shared on the network, waiting under the bell. Main never sends the content here.
 * @typedef {object} LanItem
 * @property {string} id
 * @property {'diff'|'snippet'} kind
 * @property {string} name
 * @property {string} from
 * @property {string} fp
 * @property {number} receivedAt
 * @property {number} expiresAt
 */

/**
 * One side of adding someone on the network, as main reports it.
 * @typedef {object} LanPairingView
 * @property {string} id
 * @property {'adder'|'holder'} role
 * @property {string} stage
 * @property {string} fp
 * @property {string} name
 * @property {number} expiresAt
 * @property {string} [code]
 */
