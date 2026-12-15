// git hands a diff tool two files of its own and deletes them when the
// command returns, which is almost at once: so the launcher copies them into
// a folder named with this before the app is pointed at them.
export const LEFTOVER_PREFIX = 'diffbro-git-'
