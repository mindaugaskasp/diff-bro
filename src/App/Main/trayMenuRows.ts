// The tray's menu, as ids and catalogue keys. The caller translates: a
// table translated once would freeze the language the app started in.
export function trayMenuRows(): { id: string; labelKey: string | null }[] {
  return [
    { id: 'open', labelKey: 'tray.open' },
    { id: 'quickLook', labelKey: 'tray.quickLook' },
    { id: 'separator', labelKey: null },
    { id: 'exit', labelKey: 'tray.exit' }
  ]
}
