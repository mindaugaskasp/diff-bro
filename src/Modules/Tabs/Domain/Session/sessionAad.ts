// The session is sealed with the vault's key, like a saved comparison,
// since it holds the same thing. This binds the box to this store and
// shape, so one lifted from anywhere else fails to open.
export const SESSION_AAD = 'session|v1'
