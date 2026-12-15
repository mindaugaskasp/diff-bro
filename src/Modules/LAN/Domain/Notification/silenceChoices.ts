// How long notifications can be held back: minutes, or for good.
export const SILENCE_CHOICES: readonly (number | 'forever')[] = [1, 5, 10, 30, 60, 1440, 'forever']
