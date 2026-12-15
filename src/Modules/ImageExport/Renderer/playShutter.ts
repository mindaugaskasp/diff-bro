import { SHUTTER, type ShutterClick } from '../Domain/shutter'

// White noise that falls away across its length: a click, not a swell.
function noiseBurst(audio: AudioContext, millis: number): AudioBuffer {
  const frames = Math.max(1, Math.round((audio.sampleRate * millis) / 1000))
  const buffer = audio.createBuffer(1, frames, audio.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let frame = 0; frame < frames; frame += 1) {
    samples[frame] = (Math.random() * 2 - 1) * (1 - frame / frames)
  }
  return buffer
}

// One click: noise for its body, a band around its pitch so that it snaps
// and does not hiss, and a level that falls fast enough not to ring.
function scheduleClick(audio: AudioContext, click: ShutterClick): void {
  const { at: delay, gain, ms: millis, hz: pitch } = click
  const source = Object.assign(audio.createBufferSource(), { buffer: noiseBurst(audio, millis) })
  const band = Object.assign(audio.createBiquadFilter(), { type: 'bandpass' })
  band.frequency.value = pitch
  band.Q.value = 0.8
  const level = audio.createGain()
  const start = audio.currentTime + delay
  level.gain.setValueAtTime(gain, start)
  level.gain.exponentialRampToValueAtTime(0.0001, start + millis / 1000)
  source.connect(band).connect(level).connect(audio.destination)
  source.start(start)
}

export interface ShutterRequest {
  // Makes the platform's audio; null where there is none.
  readonly makeAudio?: (() => AudioContext) | null
  readonly isEnabled?: boolean
}

const platformAudio = (): (() => AudioContext) | null =>
  typeof AudioContext === 'function' ? (): AudioContext => new AudioContext() : null

// What makes the audio for a shot, or null where the cue is off or there
// is no audio to make.
function audioFor(given: ShutterRequest): (() => AudioContext) | null {
  if (given.isEnabled === false) return null
  return 'makeAudio' in given ? (given.makeAudio ?? null) : platformAudio()
}

// The camera's shutter, made and not shipped: two bursts of filtered
// noise. It is a cue and nothing waits on it, so it is silent wherever
// there is no audio or the audio will not start. One context a shot, let
// go once the tail has played: one held open keeps a sound device awake.
export function playShutter(given: ShutterRequest = {}): void {
  const makeAudio = audioFor(given)
  if (!makeAudio) return
  try {
    const audio = makeAudio()
    for (const click of SHUTTER.clicks) scheduleClick(audio, click)
    setTimeout(() => void audio.close(), SHUTTER.totalMs)
  } catch {
    // No sound device: the picture is taken without the cue.
  }
}
