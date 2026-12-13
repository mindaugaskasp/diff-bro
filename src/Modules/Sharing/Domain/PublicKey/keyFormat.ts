// key/2 widened the fingerprint to 128 bits. A key file stays importable
// across a bump: its fingerprint is always recomputed, never read from it.
export const KEY_FORMAT = 'diffbro-key/2'
