export interface ShutterClick {
  // Seconds after the shot the click starts.
  readonly at: number
  readonly gain: number
  readonly ms: number
  readonly hz: number
}

// A camera's shutter is a sharp clack, a beat, then a softer one: the
// mirror going up and the curtain closing.
export const SHUTTER: { readonly clicks: readonly ShutterClick[]; readonly totalMs: number } = {
  clicks: [
    { at: 0, gain: 0.16, ms: 14, hz: 2400 },
    { at: 0.085, gain: 0.1, ms: 22, hz: 1500 }
  ],
  // Long enough for both clicks and their tails.
  totalMs: 260
}
