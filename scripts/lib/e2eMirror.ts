// D5 of #298: tests/e2e/ mirrors src/, so a spec's folder says what it tests.
const E2E_ROOT = 'tests/e2e'
const AREA_ROOTS = new Set(
  ['Modules', 'App', 'Shared', 'Shared/Ui'].map((area) => `${E2E_ROOT}/${area}`)
)
const APP_SIDES = ['MainProcess', 'RendererProcess', 'WindowApi']

const folderOf = (file: string): string => file.slice(0, file.lastIndexOf('/'))

function sourceCandidates(folder: string): string[] {
  const [area = '', ...rest] = folder.slice(E2E_ROOT.length + 1).split('/')
  if (area !== 'App' || rest.length === 0) return [`src/${[area, ...rest].join('/')}`]
  return APP_SIDES.map((side) => `src/App/${[side, ...rest].join('/')}`)
}

function isMirrored(folder: string, isSourceFolder: (folder: string) => boolean): boolean {
  if (folder === `${E2E_ROOT}/Support` || folder.startsWith(`${E2E_ROOT}/Support/`)) return true
  if (!folder.startsWith(`${E2E_ROOT}/`) || AREA_ROOTS.has(folder)) return false
  return sourceCandidates(folder).some(isSourceFolder)
}

export function unmirroredE2eFolders(
  files: readonly string[],
  isSourceFolder: (folder: string) => boolean
): string[] {
  const folders = [...new Set(files.map(folderOf))]
  return folders.filter((folder) => !isMirrored(folder, isSourceFolder))
}
