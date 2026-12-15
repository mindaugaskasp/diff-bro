// D70: a folder under src/ holds at most 40 files directly, and an App root only
// the files its sign-off names (D72). Pure, so the test drives it with literal lists.

export const MOST_FILES_PER_FOLDER = 40

const APP_ROOT_FILES = {
  'src/App/MainProcess': ['main.ts', 'composeMain.ts', 'startModules.ts'],
  'src/App/WindowApi': ['index.ts', 'composeWindowApi.ts', 'composePreload.ts'],
  'src/App/RendererProcess': ['index.html', 'quicklook.html', 'main.ts', 'quicklook.ts', 'App.vue'],
  'src/App/RendererProcess/Styles': ['App.css']
}

const folderOf = (file) => file.slice(0, file.lastIndexOf('/'))
const nameOf = (file) => file.slice(file.lastIndexOf('/') + 1)

/**
 * @param {string[]} files  repo-relative paths
 * @returns {Map<string, number>} files directly in each folder
 */
export function folderSizes(files) {
  const sizes = new Map()
  for (const file of files) sizes.set(folderOf(file), (sizes.get(folderOf(file)) ?? 0) + 1)
  return sizes
}

/**
 * @param {string[]} files  repo-relative paths
 * @returns {{ folder: string, count: number }[]} folders over the cap, largest first
 */
export function crowdedFolders(files) {
  return [...folderSizes(files)]
    .filter(([, count]) => count > MOST_FILES_PER_FOLDER)
    .map(([folder, count]) => ({ folder, count }))
    .sort((first, second) => second.count - first.count)
}

/**
 * @param {string[]} files  repo-relative paths
 * @returns {string[]} files in an App root that its sign-off does not name
 */
export function strayRootFiles(files) {
  return files.filter((file) => {
    const allowed = APP_ROOT_FILES[folderOf(file)]
    return allowed !== undefined && !allowed.includes(nameOf(file))
  })
}
