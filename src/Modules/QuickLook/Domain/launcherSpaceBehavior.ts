interface SpaceBehavior {
  readonly level: 'screen-saver'
  readonly windowType: 'panel'
  readonly ['visibleOnAllWorkspaces']: true
  readonly ['visibleOnFullScreen']: true
  readonly ['skipTransformProcessType']: true
}

// How the launcher leaves its own Space on macOS, or null elsewhere: always on top
// alone stays in the app's Space. A panel floats over a full-screen app itself;
// Electron's process-type transform would take the app's icon off the Dock.
export function launcherSpaceBehavior(platform: string | undefined): SpaceBehavior | null {
  if (platform !== 'darwin') return null
  return {
    level: 'screen-saver',
    windowType: 'panel',
    visibleOnAllWorkspaces: true,
    visibleOnFullScreen: true,
    skipTransformProcessType: true
  }
}
