// Catalogue keys for why a hand-off was refused. Keys, resolved at each use: a
// sentence resolved once would freeze the locale the app started in.
export const HANDOFF_ERROR_KEYS: ReadonlyMap<string, string> = new Map([
  ['unknown-recipient', 'emailNotices.oneOfThoseRecipientsIs'],
  ['bad-address', 'emailNotices.thatAddressCouldNotBe'],
  ['note-too-long', 'emailNotices.thatNoteIsTooLong'],
  ['no-mail-app', 'emailNotices.noMailAppIsSet'],
  ['invalid-ttl', 'emailNotices.rejectedSharedDiffsCannotLive'],
  ['expired', 'emailNotices.thisDiffHasAlreadyExpired'],
  ['identity-unavailable', 'emailNotices.yourIdentityKeyCouldnT']
])
