// The least a passphrase may be when a protected file is created. It is not
// asked on the way in: opening takes whatever the file was made with. The
// scrypt cost does the real work; this only stops a trivially short one.
export const MIN_PASSPHRASE_LENGTH = 8
