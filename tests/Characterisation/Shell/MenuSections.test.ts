import { describe, expect, it } from 'vitest'
import { type MenuRow, editMenu, helpMenu, securityMenu, toolsMenu } from './mainSubject'

// A command row as the menu map reads it: where it sits, its shortcut, what it sends.
interface Command {
  readonly path: string
  readonly accelerator: string | null
  readonly sends: string | null
}

const sent: string[] = []
const send = (action: string): void => {
  sent.push(action)
}

function sendsOf(row: MenuRow): string | null {
  sent.length = 0
  row.click?.()
  return sent.at(-1) ?? null
}

const pathOf = (menu: MenuRow, trail: string): string => {
  const label = menu.label ?? ''
  return trail ? `${trail} ▸ ${label}` : label
}

function commandsOf(menu: MenuRow, trail = ''): Command[] {
  const path = pathOf(menu, trail)
  if (menu.submenu) return menu.submenu.flatMap((row) => commandsOf(row, path))
  if (!menu.click) return []
  return [{ path, accelerator: menu.accelerator ?? null, sends: sendsOf(menu) }]
}

const shapesOf = (menu: MenuRow): string[] =>
  (menu.submenu ?? []).map((row) => row.role ?? row.type ?? row.label ?? '')

describe('the Edit menu', () => {
  it('is titled Edit and sends each command', () => {
    const menu = editMenu(send, false)
    expect(menu.label).toBe('Edit')
    expect(commandsOf(menu)).toEqual([
      { path: 'Edit ▸ Swap Sides', accelerator: 'CmdOrCtrl+Shift+S', sends: 'swap' },
      { path: 'Edit ▸ Copy ▸ Diff as Patch', accelerator: 'CmdOrCtrl+Shift+C', sends: 'copy-diff' },
      {
        path: 'Edit ▸ Copy ▸ Diff as File',
        accelerator: 'CmdOrCtrl+Shift+F',
        sends: 'copy-diff-file'
      },
      { path: 'Edit ▸ Copy ▸ Left Side', accelerator: 'CmdOrCtrl+Shift+1', sends: 'copy-left' },
      { path: 'Edit ▸ Copy ▸ Right Side', accelerator: 'CmdOrCtrl+Shift+2', sends: 'copy-right' },
      { path: 'Edit ▸ Apply Patch…', accelerator: null, sends: 'apply-patch' },
      { path: 'Edit ▸ Next Change', accelerator: 'F7', sends: 'next-change' },
      { path: 'Edit ▸ Previous Change', accelerator: 'Shift+F7', sends: 'previous-change' },
      { path: 'Edit ▸ Paste Mode', accelerator: 'CmdOrCtrl+T', sends: 'toggle-paste' }
    ])
  })

  it('leads with the clipboard roles on macOS only', () => {
    expect(shapesOf(editMenu(send, true))).toEqual([
      'undo',
      'redo',
      'separator',
      'cut',
      'copy',
      'paste',
      'selectAll',
      'separator',
      'Swap Sides',
      'Copy',
      'Apply Patch…',
      'separator',
      'Next Change',
      'Previous Change',
      'separator',
      'Paste Mode'
    ])
    expect(shapesOf(editMenu(send, false))).toEqual([
      'Swap Sides',
      'Copy',
      'Apply Patch…',
      'separator',
      'Next Change',
      'Previous Change',
      'separator',
      'Paste Mode'
    ])
  })

  it('gives a row with no shortcut no accelerator key at all', () => {
    const applyPatch = editMenu(send, false).submenu?.find((row) => row.label === 'Apply Patch…')
    expect(applyPatch && 'accelerator' in applyPatch).toBe(false)
  })

  it('sends the same commands on macOS', () => {
    expect(commandsOf(editMenu(send, true))).toEqual(commandsOf(editMenu(send, false)))
  })
})

describe('the Security menu', () => {
  it('groups the key, the trusted keys and the configuration', () => {
    const menu = securityMenu(send)
    expect(shapesOf(menu)).toEqual(['My Key', 'Trusted Keys', 'separator', 'Configuration'])
    expect(commandsOf(menu)).toEqual([
      {
        path: 'Security ▸ My Key ▸ Share My Public Key…',
        accelerator: null,
        sends: 'export-pubkey'
      },
      { path: 'Security ▸ My Key ▸ Replace My Key…', accelerator: null, sends: 'rotate-key' },
      {
        path: 'Security ▸ Trusted Keys ▸ Add Trusted Key…',
        accelerator: null,
        sends: 'add-trusted-key'
      },
      { path: 'Security ▸ Configuration ▸ Back Up…', accelerator: null, sends: 'config-backup' },
      { path: 'Security ▸ Configuration ▸ Restore…', accelerator: null, sends: 'config-restore' }
    ])
  })
})

describe('the Tools menu', () => {
  it('follows the Tools panel’s job groups', () => {
    expect(shapesOf(toolsMenu(send))).toEqual(['Encode', 'Format', 'Generate', 'Inspect', 'Secure'])
  })

  it('sends each tool', () => {
    expect(commandsOf(toolsMenu(send))).toEqual([
      { path: 'Tools ▸ Encode ▸ Base64', accelerator: 'CmdOrCtrl+Shift+B', sends: 'tools-base64' },
      { path: 'Tools ▸ Encode ▸ URL Encode / Decode', accelerator: null, sends: 'tools-url' },
      { path: 'Tools ▸ Format ▸ JSON', accelerator: 'CmdOrCtrl+Shift+J', sends: 'tools-json' },
      { path: 'Tools ▸ Format ▸ XML', accelerator: 'CmdOrCtrl+Shift+M', sends: 'tools-xml' },
      { path: 'Tools ▸ Format ▸ Lines', accelerator: 'CmdOrCtrl+Shift+R', sends: 'tools-lines' },
      { path: 'Tools ▸ Generate ▸ UUID', accelerator: 'CmdOrCtrl+Shift+U', sends: 'tools-uuid' },
      { path: 'Tools ▸ Generate ▸ Epoch / Date', accelerator: null, sends: 'tools-epoch' },
      { path: 'Tools ▸ Generate ▸ Checksum / Hash', accelerator: null, sends: 'tools-hash' },
      { path: 'Tools ▸ Inspect ▸ JWT Decode', accelerator: null, sends: 'tools-jwt' },
      { path: 'Tools ▸ Inspect ▸ Regex Tester', accelerator: null, sends: 'tools-regex' },
      {
        path: 'Tools ▸ Secure ▸ Encrypt / Decrypt',
        accelerator: 'CmdOrCtrl+Shift+X',
        sends: 'tools-crypt'
      }
    ])
  })
})

describe('the Help menu', () => {
  let reports = 0
  const onReportIssue = (): void => {
    reports += 1
  }
  const help = (): MenuRow => helpMenu({ send, version: '1.2.3', onReportIssue })

  it('carries the help role and the version as a disabled row', () => {
    const menu = help()
    expect(menu.role).toBe('help')
    expect(menu.label).toBe('Help')
    expect(menu.submenu?.[0]).toEqual({ label: 'Diff Bro v1.2.3', ['enabled']: false })
  })

  it('sends the shortcuts, tours and terminal panes', () => {
    expect(commandsOf(help()).slice(0, 3)).toEqual([
      { path: 'Help ▸ Keyboard Shortcuts', accelerator: null, sends: 'shortcuts' },
      { path: 'Help ▸ Tours…', accelerator: null, sends: 'settings-tours' },
      { path: 'Help ▸ Terminal Commands & Setup…', accelerator: null, sends: 'settings-cli' }
    ])
  })

  it('hands Report an Issue to its own callback, never to send', () => {
    const report = help().submenu?.at(-1)
    expect(report?.label).toBe('Report an Issue…')
    expect(report?.click).toBe(onReportIssue)
    reports = 0
    expect(report && sendsOf(report)).toBeNull()
    expect(reports).toBe(1)
  })

  it('lays the rows out version, commands, report', () => {
    expect(shapesOf(help())).toEqual([
      'Diff Bro v1.2.3',
      'separator',
      'Keyboard Shortcuts',
      'Tours…',
      'Terminal Commands & Setup…',
      'separator',
      'Report an Issue…'
    ])
  })
})
