// Scrypt's working memory is 128 × N × r bytes. This covers the pinned cost
// with room, and bounds what a hostile envelope can ask for.
export const SCRYPT_MEMORY_CAP = 256 * 1024 * 1024
