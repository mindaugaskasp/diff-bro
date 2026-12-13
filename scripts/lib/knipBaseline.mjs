// Recorded once on 2026-12-10, then only ever shortened: `<kind> <file> <name>`.
// `node scripts/check-unused.mjs --prune` drops lines whose finding is fixed.
export const KNIP_BASELINE = [
  'exports e2e/fixtures.mjs SEEN_ONBOARDING',
  'exports e2e/workerEnv.mjs BASE_DISPLAY',
  'exports e2e/workerEnv.mjs workerIndex',
  'exports scripts/lib/featureDirs.mjs FEATURES_DIR',
  'exports scripts/lib/seedLocal.mjs EXTRA_SNIPPETS',
  'exports scripts/lib/seedLocal.mjs sizeRangeDiffs',
  'exports src/main/logger.js readCurrentLog',
  'exports src/main/tray.js setStartAtLogin',
  'exports src/main/tray.js startAtLogin',
  'exports src/renderer/src/composables/useRowReorder.js REORDER_DRAG_TYPE',
  'exports src/renderer/src/composables/useSettingsDraft.js DRAFTED_KEYS',
  'exports src/renderer/src/composables/useSettingsDraft.js DRAFTED_SETTINGS',
  'exports src/renderer/src/features/onboarding/tourPlan.js SCHEMA',
  'exports src/renderer/src/features/onboarding/useTourStep.js resolveSelector',
  'unlisted tests/renderer/sfcTemplates.test.js @vue/compiler-sfc'
]
