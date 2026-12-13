// A key this machine trusts, as the trust store holds it. The address is a
// local hint its owner typed: it never travels in a key file, so it is never
// supplied by anyone else. An entry is read as it is found: the file can be
// edited by hand.
export type TrustedKey = Readonly<Record<string, unknown>>
