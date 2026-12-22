import { beforeEach, describe, expect, it } from 'vitest'
import { MENU_MAP, menuPaths } from '../../menuMap.fixture'
import { type MenuEntry, buildMenus, silentBridge } from './commandsSubject'

const bridgeCalls: string[] = []
const dispatched: string[] = []

beforeEach(() => {
  bridgeCalls.length = 0
  silentBridge('9.8.7', bridgeCalls)
})

const flagsOf = (entry: MenuEntry): string[] =>
  [
    entry.keys === undefined ? '' : `[${entry.keys}]`,
    entry.devOnly === true ? 'dev' : '',
    entry.paletteHidden === true ? 'hidden' : '',
    entry.info === true ? 'info' : ''
  ].filter((flag) => flag !== '')

function ranBy(entry: MenuEntry): string[] {
  if (!entry.run) return []
  dispatched.length = 0
  bridgeCalls.length = 0
  entry.run()
  return [...dispatched.map((action) => `→ ${action}`), ...bridgeCalls.map((call) => `⇢ ${call}`)]
}

const nameOf = (entry: MenuEntry): string => (entry.sep === true ? '—' : (entry.label ?? '?'))

// Every entry as a line: its path, what it shows, and what it runs.
function linesOf(entries: readonly MenuEntry[], path: string): string[] {
  return entries.flatMap((entry) => {
    const here = `${path} ▸ ${nameOf(entry)}`
    const line = [here, ...flagsOf(entry), ...ranBy(entry)].join(' ')
    return [line, ...linesOf(entry.items ?? [], here)]
  })
}

const isNotACommand = (entry: MenuEntry): boolean =>
  entry.sep === true || entry.info === true || entry.devOnly === true || entry.label === 'Quit'

const tree = (): readonly MenuEntry[] => buildMenus((action) => dispatched.push(action))

describe('the in-app menu bar', () => {
  it('is the approved menu map, item for item', () => {
    const sections = tree().map((section) => ({ label: section.label, items: section.items }))
    expect(menuPaths(sections, 'items', isNotACommand)).toEqual(MENU_MAP)
  })

  it('has six sections, each named by its id', () => {
    expect(tree().map((section) => [section.id, section.label])).toEqual([
      ['file', 'File'],
      ['edit', 'Edit'],
      ['view', 'View'],
      ['security', 'Security'],
      ['tools', 'Tools'],
      ['help', 'Help']
    ])
  })

  it('shows every entry with its keys, its flags and what it runs', () => {
    expect(linesOf(tree(), '')).toMatchInlineSnapshot(`
      [
        " ▸ File",
        " ▸ File ▸ Open Left… [Ctrl+1] → open-left",
        " ▸ File ▸ Open Right… [Ctrl+2] → open-right",
        " ▸ File ▸ Open File as Snippet… [Ctrl+O] → open-file-as-snippet",
        " ▸ File ▸ —",
        " ▸ File ▸ Save… [Ctrl+S] → save",
        " ▸ File ▸ Share… [Ctrl+E] → share-current",
        " ▸ File ▸ Import",
        " ▸ File ▸ Import ▸ Shared Diff… [Ctrl+I] → import-shared",
        " ▸ File ▸ Import ▸ Snippets… → import-snippets",
        " ▸ File ▸ Export",
        " ▸ File ▸ Export ▸ Diff as HTML… → export-html",
        " ▸ File ▸ Export ▸ Diff as Image… → export-image",
        " ▸ File ▸ Export ▸ Snippet as File… [Ctrl+Alt+S] → save-snippet-as-file",
        " ▸ File ▸ Export ▸ All Snippets… → export-snippets",
        " ▸ File ▸ —",
        " ▸ File ▸ New Comparison [Ctrl+Shift+T] → tab-new",
        " ▸ File ▸ New Snippet → open-new-snippet",
        " ▸ File ▸ Close Comparison [Ctrl+Shift+W] → tab-close",
        " ▸ File ▸ —",
        " ▸ File ▸ Settings… [Ctrl+,] → settings",
        " ▸ File ▸ —",
        " ▸ File ▸ Exit hidden ⇢ quit",
        " ▸ Edit",
        " ▸ Edit ▸ Swap Sides [Ctrl+Shift+S] → swap",
        " ▸ Edit ▸ Copy",
        " ▸ Edit ▸ Copy ▸ Diff as Patch [Ctrl+Shift+C] → copy-diff",
        " ▸ Edit ▸ Copy ▸ Diff as File [Ctrl+Shift+F] → copy-diff-file",
        " ▸ Edit ▸ Copy ▸ Left Side [Ctrl+Shift+1] → copy-left",
        " ▸ Edit ▸ Copy ▸ Right Side [Ctrl+Shift+2] → copy-right",
        " ▸ Edit ▸ Apply Patch… → apply-patch",
        " ▸ Edit ▸ —",
        " ▸ Edit ▸ Next Change [F7] → next-change",
        " ▸ Edit ▸ Previous Change [Shift+F7] → previous-change",
        " ▸ Edit ▸ —",
        " ▸ Edit ▸ Paste Mode [Ctrl+T] → toggle-paste",
        " ▸ View",
        " ▸ View ▸ Command Palette… [Ctrl+Shift+P] hidden → command-palette",
        " ▸ View ▸ Hide Sidebar [Ctrl+B] → toggle-sidebar",
        " ▸ View ▸ —",
        " ▸ View ▸ Display",
        " ▸ View ▸ Display ▸ Structure View [Ctrl+Shift+D] → toggle-structure",
        " ▸ View ▸ Display ▸ Split View [Ctrl+\\] → toggle-split",
        " ▸ View ▸ Display ▸ Ignore Whitespace → toggle-whitespace",
        " ▸ View ▸ Display ▸ Focus on Changes → toggle-focus",
        " ▸ View ▸ Switch to Dark Theme [Ctrl+D] → toggle-theme",
        " ▸ View ▸ Presentation Mode [F5] → toggle-presentation",
        " ▸ View ▸ —",
        " ▸ View ▸ Quick Look-up [Ctrl+Alt+Space] ⇢ quickLookToggle",
        " ▸ View ▸ Merge Conflicts… [Ctrl+Shift+K] → merge-conflicts",
        " ▸ View ▸ Notifications → notifications",
        " ▸ View ▸ —",
        " ▸ View ▸ Zoom",
        " ▸ View ▸ Zoom ▸ Zoom In [Ctrl++] hidden → zoom-in",
        " ▸ View ▸ Zoom ▸ Zoom Out [Ctrl+-] hidden → zoom-out",
        " ▸ View ▸ Zoom ▸ Reset Zoom [Ctrl+0] hidden → zoom-reset",
        " ▸ View ▸ — dev",
        " ▸ View ▸ Toggle Developer Tools dev hidden ⇢ toggleDevTools",
        " ▸ Security",
        " ▸ Security ▸ My Key",
        " ▸ Security ▸ My Key ▸ Share My Public Key… → export-pubkey",
        " ▸ Security ▸ My Key ▸ Replace My Key… → rotate-key",
        " ▸ Security ▸ Add Trusted Key… → add-trusted-key",
        " ▸ Security ▸ —",
        " ▸ Security ▸ Configuration",
        " ▸ Security ▸ Configuration ▸ Back Up… → config-backup",
        " ▸ Security ▸ Configuration ▸ Restore… → config-restore",
        " ▸ Tools",
        " ▸ Tools ▸ Search Tools… hidden → tools-palette",
        " ▸ Tools ▸ —",
        " ▸ Tools ▸ Encode",
        " ▸ Tools ▸ Encode ▸ Base64 [Ctrl+Shift+B] → tools-base64",
        " ▸ Tools ▸ Encode ▸ URL → tools-url",
        " ▸ Tools ▸ Format",
        " ▸ Tools ▸ Format ▸ JSON [Ctrl+Shift+J] → tools-json",
        " ▸ Tools ▸ Format ▸ XML [Ctrl+Shift+M] → tools-xml",
        " ▸ Tools ▸ Format ▸ Lines [Ctrl+Shift+R] → tools-lines",
        " ▸ Tools ▸ Generate",
        " ▸ Tools ▸ Generate ▸ UUID [Ctrl+Shift+U] → tools-uuid",
        " ▸ Tools ▸ Generate ▸ Epoch → tools-epoch",
        " ▸ Tools ▸ Generate ▸ Checksum → tools-hash",
        " ▸ Tools ▸ Inspect",
        " ▸ Tools ▸ Inspect ▸ JWT → tools-jwt",
        " ▸ Tools ▸ Inspect ▸ Regex → tools-regex",
        " ▸ Tools ▸ Secure & Apply",
        " ▸ Tools ▸ Secure & Apply ▸ Encrypt [Ctrl+Shift+X] → tools-crypt",
        " ▸ Help",
        " ▸ Help ▸ Diff Bro v9.8.7 info",
        " ▸ Help ▸ —",
        " ▸ Help ▸ Keyboard Shortcuts → shortcuts",
        " ▸ Help ▸ Tours… → settings-tours",
        " ▸ Help ▸ Terminal Commands & Setup… → settings-cli",
        " ▸ Help ▸ —",
        " ▸ Help ▸ Report an Issue… ⇢ reportIssue",
      ]
    `)
  })
})
