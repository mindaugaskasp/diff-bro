// The only sealed-file version this release writes or opens. Matching exactly
// retires a vulnerable format by a bump: the key derivation and both bindings
// carry this text, so a bump re-keys and re-binds. share/4 seals to an
// audience: one content key, wrapped once for each recipient.
export const SHARE_FORMAT = 'diffbro-share/4'
