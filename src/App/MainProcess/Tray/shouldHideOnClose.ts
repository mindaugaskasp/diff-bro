import { hasTray } from './hasTray'

// Whether the window's close button hides it rather than ending it. Every
// path out of the app says it is quitting first: without that, Exit would
// hide the window and leave the process running.
export function shouldHideOnClose({
  platform,
  closeToTray: isToTray,
  quitting: isQuitting
}: {
  readonly platform: string
  // Unset means on.
  readonly ['closeToTray']?: boolean | undefined
  readonly ['quitting']: boolean
}): boolean {
  if (!hasTray(platform) || isQuitting) return false
  return isToTray !== false
}
