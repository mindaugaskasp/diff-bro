import { describe, expect, it } from 'vitest'
import {
  MOST_FILES_PER_FOLDER,
  crowdedFolders,
  folderSizes,
  strayRootFiles
} from '../../scripts/lib/folderLimits.mjs'

const filesIn = (folder: string, count: number): string[] =>
  Array.from({ length: count }, (...[, index]) => `${folder}/file${String(index)}.ts`)

describe('folderSizes', () => {
  it('counts only the files directly in each folder', () => {
    const sizes = folderSizes(['src/Shared/Ui/Row/ageOf.ts', 'src/Shared/Ui/Row/Styles/Row.css'])
    expect([...sizes]).toEqual([
      ['src/Shared/Ui/Row', 1],
      ['src/Shared/Ui/Row/Styles', 1]
    ])
  })
})

describe('crowdedFolders', () => {
  it('is quiet at the cap', () => {
    expect(crowdedFolders(filesIn('src/Modules/Onboarding/Domain', MOST_FILES_PER_FOLDER))).toEqual(
      []
    )
  })

  it('reports a folder one file over the cap, largest first', () => {
    const files = [
      ...filesIn('src/Modules/Vault/Domain', MOST_FILES_PER_FOLDER + 1),
      ...filesIn('src/Modules/Tabs/Domain', MOST_FILES_PER_FOLDER + 3),
      ...filesIn('src/Modules/Tabs/Domain/Closing', MOST_FILES_PER_FOLDER)
    ]
    expect(crowdedFolders(files)).toEqual([
      { folder: 'src/Modules/Tabs/Domain', count: 43 },
      { folder: 'src/Modules/Vault/Domain', count: 41 }
    ])
  })
})

describe('strayRootFiles', () => {
  it('allows the entries and composition roots the sign-off names', () => {
    const roots = [
      'src/App/MainProcess/main.ts',
      'src/App/MainProcess/composeMain.ts',
      'src/App/MainProcess/startModules.ts',
      'src/App/WindowApi/index.ts',
      'src/App/WindowApi/composeWindowApi.ts',
      'src/App/WindowApi/composePreload.ts',
      'src/App/RendererProcess/index.html',
      'src/App/RendererProcess/quicklook.html',
      'src/App/RendererProcess/main.ts',
      'src/App/RendererProcess/quicklook.ts',
      'src/App/RendererProcess/App.vue',
      'src/App/RendererProcess/Styles/App.css'
    ]
    expect(strayRootFiles(roots)).toEqual([])
  })

  it('reports any other file dropped into an App root', () => {
    const files = [
      'src/App/MainProcess/appTray.ts',
      'src/App/WindowApi/lanApi.ts',
      'src/App/RendererProcess/useUiStore.ts',
      'src/App/RendererProcess/Styles/Toolbar.css',
      'src/App/MainProcess/Tray/appTray.ts'
    ]
    expect(strayRootFiles(files)).toEqual(files.slice(0, 4))
  })

  it('leaves folders outside the App roots alone', () => {
    expect(strayRootFiles(['src/Shared/Ui/Row/ageOf.ts', 'src/Modules/Tabs/index.ts'])).toEqual([])
  })
})
