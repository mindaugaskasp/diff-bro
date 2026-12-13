// Recorded once on 2026-12-10, then only ever shortened: `<kind> <file> <name>`.
// `node scripts/check-unused.mjs --prune` drops lines whose finding is fixed.
export const KNIP_BASELINE = [
  'duplicates src/renderer/src/utils/themes.js SYSTEM_THEME|DEFAULT_THEME',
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
  'exports src/renderer/src/utils/settingsDefaults.js DEFAULT_MAX_SNIPPET_SIZE_KB',
  'exports src/renderer/src/utils/settingsDefaults.js DEFAULT_SNIPPET_DIALOG_SIZE',
  'exports src/renderer/src/utils/settingsDefaults.js DIALOG_SIZE_MAX',
  'exports src/renderer/src/utils/settingsDefaults.js DIALOG_SIZE_MIN',
  'exports src/renderer/src/utils/settingsDefaults.js SIDEBAR_PANELS',
  'exports src/renderer/src/utils/settingsDefaults.js defaultFileLimits',
  'exports src/renderer/src/utils/settingsDefaults.js readDialogSizes',
  'exports src/renderer/src/utils/settingsDefaults.js readFileLimits',
  'exports src/renderer/src/utils/themes.js SYSTEM_THEME',
  'unlisted tests/renderer/sfcTemplates.test.js @vue/compiler-sfc'
]
