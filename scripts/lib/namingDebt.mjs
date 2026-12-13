// Measured once on 2026-12-10, then only ever lowered.
// `node scripts/check-naming-debt.mjs --retighten` lowers numbers and drops cleared files.
/** @type {Record<string, number>} */
export const NAMING_DEBT = {
  'tests/setup.js': 5
}
