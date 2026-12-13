// A named startup step: one failing must not skip the ones after it.
export type StartupStep = readonly [string, () => unknown]
