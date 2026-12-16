import { describe, expect, it } from 'vitest'
import { unmirroredE2eFolders } from '../../scripts/lib/e2eMirror.ts'

const SOURCE_FOLDERS = new Set([
  'src/Modules',
  'src/Modules/QuickLook',
  'src/App',
  'src/App/MainProcess',
  'src/App/MainProcess/Boot',
  'src/App/RendererProcess/Sidebar',
  'src/Shared',
  'src/Shared/Ui',
  'src/Shared/Ui/Dialog'
])
const isSourceFolder = (folder: string): boolean => SOURCE_FOLDERS.has(folder)

describe('unmirroredE2eFolders', () => {
  it('accepts a module, an App concern from any process, a Shared area and Support', () => {
    const specs = [
      'tests/e2e/Modules/QuickLook/compact.spec.ts',
      'tests/e2e/App/Boot/smoke.spec.ts',
      'tests/e2e/App/Sidebar/collapse.spec.ts',
      'tests/e2e/Shared/Ui/Dialog/layout.spec.ts',
      'tests/e2e/Support/fixtures.ts'
    ]
    expect(unmirroredE2eFolders(specs, isSourceFolder)).toEqual([])
  })

  it('reports a folder no src/ folder matches, once', () => {
    const specs = [
      'tests/e2e/Modules/Quicklook/compact.spec.ts',
      'tests/e2e/Modules/Quicklook/draft.spec.ts',
      'tests/e2e/App/Nowhere/smoke.spec.ts'
    ]
    expect(unmirroredE2eFolders(specs, isSourceFolder)).toEqual([
      'tests/e2e/Modules/Quicklook',
      'tests/e2e/App/Nowhere'
    ])
  })

  it('reports a spec outside the three mirrored areas and Support', () => {
    expect(
      unmirroredE2eFolders(['tests/e2e/smoke.spec.ts', 'tests/e2e/Misc/a.spec.ts'], isSourceFolder)
    ).toEqual(['tests/e2e', 'tests/e2e/Misc'])
  })

  it('reports a spec left at an area root, above any module, concern or Ui area', () => {
    const specs = [
      'tests/e2e/Modules/x.spec.ts',
      'tests/e2e/App/x.spec.ts',
      'tests/e2e/Shared/Ui/x.spec.ts',
      'tests/e2e/Shared/x.spec.ts'
    ]
    expect(unmirroredE2eFolders(specs, isSourceFolder)).toEqual([
      'tests/e2e/Modules',
      'tests/e2e/App',
      'tests/e2e/Shared/Ui',
      'tests/e2e/Shared'
    ])
  })
})
