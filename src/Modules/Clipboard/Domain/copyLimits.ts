const MEBIBYTE = 1024 * 1024

// Caps on what a renderer may ask main to put on the clipboard or stage.
export const COPY_LIMITS = {
  textBytes: 10 * MEBIBYTE,
  fileBytes: 64 * MEBIBYTE,
  stagedBytes: 128 * MEBIBYTE
} as const
