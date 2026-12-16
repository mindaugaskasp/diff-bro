// D70: a folder under src/ holds at most 40 files directly, and an App root only
// the files its sign-off names (D72).
export const MOST_FILES_PER_FOLDER = 40

export interface CrowdedFolder {
  readonly folder: string
  readonly count: number
}

const APP_ROOT_FILES = new Map<string, readonly string[]>([
  ['src/App/MainProcess', ['main.ts', 'composeMain.ts', 'startModules.ts']],
  ['src/App/WindowApi', ['index.ts', 'composeWindowApi.ts', 'composePreload.ts']],
  [
    'src/App/RendererProcess',
    ['index.html', 'quicklook.html', 'main.ts', 'quicklook.ts', 'App.vue']
  ],
  ['src/App/RendererProcess/Styles', ['App.css']]
])

const folderOf = (file: string): string => file.slice(0, file.lastIndexOf('/'))
const nameOf = (file: string): string => file.slice(file.lastIndexOf('/') + 1)

export function folderSizes(files: readonly string[]): Map<string, number> {
  const sizes = new Map<string, number>()
  for (const file of files) sizes.set(folderOf(file), (sizes.get(folderOf(file)) ?? 0) + 1)
  return sizes
}

export function crowdedFolders(files: readonly string[]): CrowdedFolder[] {
  return [...folderSizes(files)]
    .filter(([, count]) => count > MOST_FILES_PER_FOLDER)
    .map(([folder, count]) => ({ folder, count }))
    .toSorted((first, second) => second.count - first.count)
}

export function strayRootFiles(files: readonly string[]): string[] {
  return files.filter((file) => {
    const allowed = APP_ROOT_FILES.get(folderOf(file))
    return allowed !== undefined && !allowed.includes(nameOf(file))
  })
}
