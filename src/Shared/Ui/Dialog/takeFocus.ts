// A dialog opens with focus inside it: on the field that asks for it, else its
// primary, else the panel. The autofocus attribute alone fires once per page.
export function takeFocus(panel: HTMLElement): void {
  if (panel.contains(panel.ownerDocument.activeElement)) return
  const target =
    panel.querySelector<HTMLElement>('[autofocus]') ??
    panel.querySelector<HTMLElement>('.btn-primary:not(:disabled)') ??
    panel
  target.focus()
}
