interface SpaceBehavior {
  readonly level: 'screen-saver'
  readonly ['visibleOnAllWorkspaces']: true
  readonly ['visibleOnFullScreen']: true
}

// How the launcher is told to leave its own Space, or null where that
// means nothing. Always on top alone keeps a macOS window in the app's
// Space, so over a full-screen app the shortcut seems to do nothing.
export function launcherSpaceBehavior(platform: string | undefined): SpaceBehavior | null {
  if (platform !== 'darwin') return null
  return { level: 'screen-saver', visibleOnAllWorkspaces: true, visibleOnFullScreen: true }
}
