const DEBUG_SWITCHES = ['remote-debugging-port', 'remote-debugging-pipe']

export function isDebugLaunch(hasSwitch: (name: string) => boolean): boolean {
  return DEBUG_SWITCHES.some((name) => hasSwitch(name))
}
