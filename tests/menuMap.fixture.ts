// The approved menu map (specs/2026-10-27-label-vocabulary): every item as its
// path of labels. Both menus, native and in-app, are held to this one list.
// View's two rows that follow the window are named as a shown sidebar and a
// light theme name them.
export const MENU_MAP = [
  'File ▸ Open Left…',
  'File ▸ Open Right…',
  'File ▸ Open File as Snippet…',
  'File ▸ Save…',
  'File ▸ Share…',
  'File ▸ Import ▸ Shared Diff…',
  'File ▸ Import ▸ Snippets…',
  'File ▸ Export ▸ Diff as HTML…',
  'File ▸ Export ▸ Diff as Image…',
  'File ▸ Export ▸ Snippet as File…',
  'File ▸ Export ▸ All Snippets…',
  'File ▸ New Comparison',
  'File ▸ New Snippet',
  'File ▸ Close Comparison',
  'File ▸ Settings…',
  'File ▸ Exit',
  'Edit ▸ Swap Sides',
  'Edit ▸ Copy ▸ Diff as Patch',
  'Edit ▸ Copy ▸ Diff as File',
  'Edit ▸ Copy ▸ Left Side',
  'Edit ▸ Copy ▸ Right Side',
  'Edit ▸ Apply Patch…',
  'Edit ▸ Next Change',
  'Edit ▸ Previous Change',
  'Edit ▸ Paste Mode',
  'View ▸ Command Palette…',
  'View ▸ Hide Sidebar',
  'View ▸ Display ▸ Structure View',
  'View ▸ Display ▸ Split View',
  'View ▸ Display ▸ Ignore Whitespace',
  'View ▸ Display ▸ Focus on Changes',
  'View ▸ Switch to Dark Theme',
  'View ▸ Presentation Mode',
  'View ▸ Quick Look-up',
  'View ▸ Merge Conflicts…',
  'View ▸ Notifications',
  'View ▸ Zoom ▸ Zoom In',
  'View ▸ Zoom ▸ Zoom Out',
  'View ▸ Zoom ▸ Reset Zoom',
  'Security ▸ My Key ▸ Share My Public Key…',
  'Security ▸ My Key ▸ Replace My Key…',
  'Security ▸ Add Trusted Key…',
  'Security ▸ Configuration ▸ Back Up…',
  'Security ▸ Configuration ▸ Restore…',
  'Tools ▸ Search Tools…',
  'Tools ▸ Encode ▸ Base64',
  'Tools ▸ Encode ▸ URL',
  'Tools ▸ Format ▸ JSON',
  'Tools ▸ Format ▸ XML',
  'Tools ▸ Format ▸ Lines',
  'Tools ▸ Generate ▸ UUID',
  'Tools ▸ Generate ▸ Epoch',
  'Tools ▸ Generate ▸ Checksum',
  'Tools ▸ Inspect ▸ JWT',
  'Tools ▸ Inspect ▸ Regex',
  'Tools ▸ Secure & Apply ▸ Encrypt',
  'Help ▸ Keyboard Shortcuts',
  'Help ▸ Tours…',
  'Help ▸ Terminal Commands & Setup…',
  'Help ▸ Report an Issue…'
]

type MenuNode = Readonly<Record<string, unknown>>

const isNodeList = (nested: unknown): nested is readonly MenuNode[] => Array.isArray(nested)

const labelOf = (node: MenuNode): string => {
  const label = node['label']
  return typeof label === 'string' ? label : ''
}

// Leaf paths of a menu tree. `children` names the submenu key; `skip` drops
// rows that are not commands (separators, roles, the version line, dev-only).
export function menuPaths(
  ...[tree, children, skip, prefix = []]: [
    tree: readonly MenuNode[],
    children: string,
    skip: (node: MenuNode) => boolean,
    prefix?: readonly string[]
  ]
): string[] {
  return tree
    .filter((node) => !skip(node))
    .flatMap((node) => {
      const path = [...prefix, labelOf(node)]
      const nested = node[children]
      return isNodeList(nested) ? menuPaths(nested, children, skip, path) : [path.join(' ▸ ')]
    })
}
