// Everything a Claude client sends is untrusted input, so each part is capped.
export const INPUT_LIMITS = {
  name: 200,
  note: 2000,
  query: 200,
  id: 100,
  tag: 40,
  tags: 20,
  textBytes: 1024 * 1024
} as const
