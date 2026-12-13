import { fieldOf } from '../Legacy/fieldOf'

// Tells the window whose page sent a request from the rest that are open.
export function pageMatcherOf(
  caller: unknown
): (open: { readonly webContents: unknown }) => boolean {
  const sender = fieldOf(caller, 'sender')
  return (open) => open.webContents === sender
}
