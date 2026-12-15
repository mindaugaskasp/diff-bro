import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SIDE_NAME,
  FOLD_ORDER,
  MAX_SIDE_NAME,
  type ToolbarState,
  type View,
  canIgnoreWhitespace,
  canSplitView,
  hasSplitPanes,
  isDefaultSideName,
  rowFormatKey,
  rowTags,
  shouldOpenSemantic,
  shouldRestoreSemantic,
  sideName,
  toolbarActions
} from './chromeSubject'

const STATE: ToolbarState = {
  isStreamed: false,
  hasUnsavedWork: true,
  canSave: true,
  isReady: true,
  comparableKind: 'text',
  isSavedDiff: false,
  isPaste: false,
  canExportImage: true,
  isSpreadsheet: false
}

const actionWith = (id: string, state: Partial<ToolbarState> = {}): unknown =>
  toolbarActions({ ...STATE, ...state }).find((action) => action.id === id)

const TEXT: View = { isReady: true, mode: 'files', comparableKind: 'text' }

describe('the toolbar of a comparison', () => {
  it('is one row an action, in the order they stand on the bar', () => {
    expect(toolbarActions(STATE)).toEqual([
      {
        id: 'toggle-paste',
        labelKey: 'appToolbar.pasteMode',
        tipKey: 'appToolbar.tips.comparePasted',
        icon: 'clipboard',
        isDisabled: false,
        isActive: false,
        isPinned: false
      },
      {
        id: 'save',
        labelKey: 'common.save',
        tipKey: 'appToolbar.tips.save',
        icon: 'save',
        isDisabled: false,
        isLabelled: true,
        isPinned: true
      },
      {
        id: 'share-current',
        labelKey: 'appToolbar.share',
        tipKey: 'appToolbar.tips.share',
        icon: 'share',
        isDisabled: false,
        isPinned: false
      },
      {
        id: 'copy-diff',
        labelKey: 'appToolbar.copyDiff',
        tipKey: 'appToolbar.tips.copy',
        icon: 'copy',
        isDisabled: false,
        isPinned: false
      },
      {
        id: 'export-image',
        labelKey: 'appToolbar.capture',
        tipKey: 'appToolbar.tips.capture',
        icon: 'image',
        isDisabled: false,
        isPinned: false
      }
    ])
  })

  it('sheds the picture first and sharing last, and never the save', () => {
    expect(FOLD_ORDER).toEqual(['export-image', 'copy-diff', 'toggle-paste', 'share-current'])
  })

  it('offers the way back to files while pasting, lit, and no input mode on a saved diff', () => {
    expect(actionWith('toggle-paste', { isPaste: true })).toMatchObject({
      labelKey: 'appToolbar.fileMode',
      tipKey: 'appToolbar.tips.backToFiles',
      icon: 'file',
      isActive: true
    })
    expect(actionWith('toggle-paste', { isSavedDiff: true })).toBeUndefined()
  })

  it('saves only where there is unsaved work, saying why not, and not at all on a proposal', () => {
    expect(actionWith('save', { hasUnsavedWork: false })).toMatchObject({
      isDisabled: true,
      tipKey: 'appToolbar.tips.alreadySaved'
    })
    expect(actionWith('save', { hasUnsavedWork: false, canSave: false })).toMatchObject({
      isDisabled: true,
      tipKey: 'appToolbar.tips.save'
    })
    expect(actionWith('save', { isStreamed: true })).toMatchObject({
      tipKey: 'diffNotices.tooLargeToSaveA'
    })
    expect(actionWith('save', { isProposal: true })).toBeUndefined()
    expect(toolbarActions({ ...STATE, isProposal: true })).toHaveLength(4)
  })

  it('shares only what can be saved', () => {
    expect(actionWith('share-current', { canSave: false })).toMatchObject({
      isDisabled: true,
      tipKey: 'appToolbar.tips.share'
    })
    expect(actionWith('share-current', { isStreamed: true })).toMatchObject({
      tipKey: 'diffNotices.tooLargeToShareA'
    })
  })

  it('copies a diff of text only, once both sides are there', () => {
    expect(actionWith('copy-diff', { isReady: false })).toMatchObject({
      isDisabled: true,
      tipKey: 'appToolbar.tips.copy'
    })
    expect(actionWith('copy-diff', { comparableKind: 'spreadsheet' })).toMatchObject({
      isDisabled: true,
      tipKey: 'appToolbar.tips.copyTextOnly'
    })
    expect(
      actionWith('copy-diff', { comparableKind: 'spreadsheet', isStreamed: true })
    ).toMatchObject({ tipKey: 'diffNotices.tooLargeToCopyAs' })
  })

  it('takes a picture where there is one to take, a grid having no lines to narrow it to', () => {
    expect(actionWith('export-image', { canExportImage: false })).toMatchObject({
      isDisabled: true,
      tipKey: 'appToolbar.tips.captureNeedsFiles'
    })
    expect(
      actionWith('export-image', { canExportImage: false, isSpreadsheet: true })
    ).toMatchObject({ tipKey: 'appToolbar.tips.captureNeedsFiles' })
    expect(actionWith('export-image', { isSpreadsheet: true })).toMatchObject({
      isDisabled: false,
      tipKey: 'appToolbar.tips.captureGrid'
    })
  })
})

describe('a saved row', () => {
  it('leads with the format it was saved in, where it recorded one', () => {
    expect(rowFormatKey({ format: 'xlsx' })).toBe('xlsx')
    for (const entry of [{ format: '' }, {}, null, undefined])
      expect(rowFormatKey(entry)).toBeNull()
  })

  it('shows its own tags, without the one that only says it was imported', () => {
    expect(rowTags({ tags: ['work', 'imported', 'api'] })).toEqual(['work', 'api'])
    for (const entry of [{ tags: ['imported'] }, {}, { tags: null }, null])
      expect(rowTags(entry)).toEqual([])
  })
})

describe('what a pasted side is called', () => {
  it('is the name it was given, on one line, trimmed, sixty characters at most', () => {
    expect(MAX_SIDE_NAME).toBe(60)
    expect(sideName('left', '  staging\n response   body ')).toBe('staging response body')
    expect(sideName('right', 'x'.repeat(61))).toBe('x'.repeat(60))
    expect(sideName('left', 7)).toBe('7')
  })

  it('is the placeholder of its side where it was given none', () => {
    expect(DEFAULT_SIDE_NAME).toEqual({ left: 'Left (pasted)', right: 'Right (pasted)' })
    expect(sideName('left')).toBe('Left (pasted)')
    expect(sideName('right', '   ')).toBe('Right (pasted)')
    expect(sideName('right', null)).toBe('Right (pasted)')
    expect(sideName('middle', '')).toBe('Left (pasted)')
  })

  it('can be told from a name someone chose', () => {
    expect(isDefaultSideName('Left (pasted)')).toBe(true)
    expect(isDefaultSideName('Right (pasted)')).toBe(true)
    for (const name of ['left (pasted)', 'Left', '', undefined])
      expect(isDefaultSideName(name)).toBe(false)
  })
})

describe('the view options a comparison has', () => {
  it('splits text and diagrams, once both sides are there and nothing is being pasted', () => {
    expect(canSplitView(TEXT)).toBe(true)
    expect(canSplitView({ ...TEXT, comparableKind: 'diagram' })).toBe(true)
    for (const other of [
      { comparableKind: 'spreadsheet' },
      { comparableKind: 'streamed' },
      { mode: 'paste' },
      { isReady: false }
    ]) {
      expect(canSplitView({ ...TEXT, ...other })).toBe(false)
    }
    expect(canSplitView(null)).toBe(false)
  })

  it('ignores whitespace in text alone', () => {
    expect(canIgnoreWhitespace(TEXT)).toBe(true)
    for (const other of [{ comparableKind: 'diagram' }, { mode: 'paste' }, { isReady: false }]) {
      expect(canIgnoreWhitespace({ ...TEXT, ...other })).toBe(false)
    }
    expect(canIgnoreWhitespace(null)).toBe(false)
  })

  it('names each side over its own half before anything is loaded, in a grid, and side by side', () => {
    expect(hasSplitPanes({ isReady: false })).toBe(true)
    expect(hasSplitPanes({ isReady: true, comparableKind: 'spreadsheet' })).toBe(true)
    expect(hasSplitPanes({ ...TEXT, isSideBySide: true })).toBe(true)
    expect(hasSplitPanes({ ...TEXT, comparableKind: 'diagram', isSideBySide: true })).toBe(true)
    expect(hasSplitPanes({ ...TEXT, isSideBySide: false })).toBe(false)
    expect(hasSplitPanes(TEXT)).toBe(false)
    expect(hasSplitPanes({ isReady: true, comparableKind: 'tree', isSideBySide: true })).toBe(false)
  })

  it('opens diagrams, lockfiles and delimited text in the view they are for', () => {
    expect(shouldOpenSemantic({ canCompareDiagram: true })).toBe(true)
    expect(shouldOpenSemantic({ canCompareDeps: true })).toBe(true)
    expect(shouldOpenSemantic({ delimitedFormat: ',' })).toBe(true)
    for (const view of [{}, { delimitedFormat: null }, { delimitedFormat: '' }, null]) {
      expect(shouldOpenSemantic(view)).toBe(false)
    }
  })

  it('reopens a snapshot in the view it recorded, or the one its files ask for', () => {
    const diagram = { canCompareDiagram: true }
    expect(shouldRestoreSemantic({ semanticView: false }, diagram)).toBe(false)
    expect(shouldRestoreSemantic({ semanticView: true }, {})).toBe(true)
    expect(shouldRestoreSemantic({}, diagram)).toBe(true)
    expect(shouldRestoreSemantic({ semanticView: 'yes' }, {})).toBe(false)
    expect(shouldRestoreSemantic(null, diagram)).toBe(true)
  })
})
