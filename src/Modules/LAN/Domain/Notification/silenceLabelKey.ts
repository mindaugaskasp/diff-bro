import { SILENCE_ROWS } from './silenceRows'

// The text of one length of silence; an hour's, for a length that is not offered.
export function silenceLabelKey(choice: unknown): string {
  return SILENCE_ROWS.find((row) => row.choice === choice)?.labelKey ?? 'lan.silence.choice.60'
}
