import { isSecret } from './isSecret'
import { SECRET_MASK } from './secretMask'

// What a preview shows: the mask for a secret, whatever it was handed, and
// otherwise the text. A caller skips opening a secret at all; this keeps
// its text out of a preview even if one did not.
export function previewText(
  entry: { readonly ['secret']?: unknown } | null | undefined,
  text?: string
): string {
  return isSecret(entry) ? SECRET_MASK : (text ?? '')
}
