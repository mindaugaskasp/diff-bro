import type { MenuView } from '../Contract/MenuViewSchema'

// What the menus ask of the app: quitting, its version and build, the
// asking page's DevTools, a language, and Report an Issue, which confirms
// before anything leaves.
export interface AppMenuPorts {
  readonly quit: () => void
  readonly version: () => string
  readonly isPackaged: () => boolean
  readonly toggleDevTools: (caller: unknown) => void
  readonly setLocale: (locale: unknown) => void
  readonly noteView: (view: MenuView) => void
  readonly reportIssue: (caller: unknown, title: unknown) => Promise<'opened' | 'canceled'>
}
