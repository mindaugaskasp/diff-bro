// Weak by modern standards, and that is why they are here: a checksum tool
// answers "does this match what they published", and what is published is
// often still MD5 or SHA-1.
export const HASH_ALGORITHMS: readonly string[] = ['md5', 'sha1', 'sha256', 'sha512']
