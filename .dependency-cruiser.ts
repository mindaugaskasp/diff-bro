// The import table of specs/2026-12-10-typescript-migration/plan.md, and import
// cycles. scripts/checkArchitecture.ts runs it and holds the known cycles.
import type { IConfiguration, IForbiddenRuleType } from 'dependency-cruiser'

const MODULE = '^src/Modules/([^/]+)/'
const ZOD = '^node_modules/zod/'

// The npm packages a module's Infrastructure may wrap; Domain and Application stay package-free.
const INFRASTRUCTURE_PACKAGES: Record<string, readonly string[]> = {
  Spreadsheet: ['fflate', 'saxen'],
  Backup: ['fflate'],
  Comparison: ['chardet']
}

const wrappedPackages = Object.entries(INFRASTRUCTURE_PACKAGES).map(
  ([module, packages]): IForbiddenRuleType => ({
    name: `${module}-infrastructure-packages`,
    comment: `${module}'s Infrastructure wraps ${packages.join(' and ')} and no other package.`,
    severity: 'error',
    from: { path: `^src/Modules/${module}/Infrastructure/` },
    to: { path: '^node_modules/', pathNot: `^node_modules/(electron|${packages.join('|')})/` }
  })
)

const layer = (name: string, comment: string, allowed: string | string[]): IForbiddenRuleType => ({
  name: `${name}-imports`,
  comment,
  severity: 'error',
  from: { path: `${MODULE}${name}/` },
  to: { pathNot: allowed }
})

const CONFIGURATION: IConfiguration = {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'module-isolation',
      comment: 'A module never imports another module, not even its index (D22).',
      severity: 'error',
      from: { path: MODULE },
      to: { path: '^src/Modules/', pathNot: '^src/Modules/$1/' }
    },
    {
      name: 'module-not-app',
      comment: 'A module never imports App (D23).',
      severity: 'error',
      from: { path: MODULE },
      to: { path: '^src/App/' }
    },
    {
      name: 'shared-stands-alone',
      comment: 'Shared imports no module and no App (D23).',
      severity: 'error',
      from: { path: '^src/Shared/' },
      to: { path: '^src/(Modules|App)/' }
    },
    layer('Domain', 'Domain is pure: itself, the kernel and Zod types.', [
      '^src/Modules/$1/Domain/',
      '^src/Shared/Kernel/',
      ZOD
    ]),
    layer('Contract', 'Contract is schemas and channels over Domain.', [
      '^src/Modules/$1/(Domain|Contract)/',
      '^src/Shared/(Kernel|Ipc)/',
      ZOD
    ]),
    layer('Application', 'Application reaches the outside only through ports.', [
      '^src/Modules/$1/(Domain|Contract|Application)/',
      '^src/Shared/(Kernel|Ports)/'
    ]),
    {
      ...layer('Infrastructure', 'Infrastructure never imports the renderer or the UI kit.', [
        '^src/Modules/$1/(Domain|Contract|Application|Infrastructure)/',
        '^src/Shared/(Kernel|Ports|Ipc|I18n)/',
        '^node_modules/electron/'
      ]),
      to: {
        dependencyTypesNot: ['core'],
        pathNot: [
          '^src/Modules/$1/(Domain|Contract|Application|Infrastructure)/',
          '^src/Shared/(Kernel|Ports|Ipc|I18n)/',
          '^node_modules/'
        ]
      }
    },
    ...wrappedPackages,
    {
      name: 'infrastructure-packages-are-named',
      comment: 'A module with no entry in INFRASTRUCTURE_PACKAGES wraps no npm package.',
      severity: 'error',
      from: {
        path: `${MODULE}Infrastructure/`,
        pathNot: `^src/Modules/(${Object.keys(INFRASTRUCTURE_PACKAGES).join('|')})/`
      },
      to: { path: '^node_modules/', pathNot: '^node_modules/electron/' }
    },
    layer(
      'Renderer',
      'Renderer never touches Node, Electron or the main-side layers (hard rule 3).',
      [
        '^src/Modules/$1/(Domain|Contract|Renderer)/',
        '^src/Shared/(Kernel|Ports|I18n|Ui)/',
        '^node_modules/(vue|pinia|@vue)/'
      ]
    ),
    {
      name: 'app-main-uses-module-index',
      comment: 'App/MainProcess reaches a module only through its index.ts.',
      severity: 'error',
      from: { path: '^src/App/MainProcess/' },
      to: { path: '^src/Modules/', pathNot: '^src/Modules/[^/]+/index\\.ts$' }
    },
    {
      name: 'app-renderer-uses-module-renderer',
      comment: 'App/RendererProcess reaches a module only through its renderer.ts.',
      severity: 'error',
      from: { path: '^src/App/RendererProcess/' },
      to: { path: '^src/Modules/', pathNot: '^src/Modules/[^/]+/renderer\\.ts$' }
    },
    {
      name: 'app-preload-uses-contracts',
      comment: 'App/WindowApi builds window.api from contracts and nothing else of ours.',
      severity: 'error',
      from: { path: '^src/App/WindowApi/' },
      to: {
        path: '^src/',
        pathNot: ['^src/Modules/[^/]+/Contract/', '^src/Shared/Ipc/', '^src/App/WindowApi/']
      }
    },
    {
      name: 'no-orphans',
      comment: 'A file under the new layout that nothing imports is dead.',
      severity: 'error',
      from: {
        orphan: true,
        path: '^src/(Modules|Shared|App)/',
        pathNot: ['(^|/)(index|renderer|main|quicklook|xlsxWorker)\\.ts$', '\\.d\\.ts$']
      },
      to: {}
    }
  ],
  options: {
    doNotFollow: { path: ['node_modules'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.base.json' },
    enhancedResolveOptions: {
      extensions: ['.ts', '.js', '.mjs', '.vue', '.json'],
      mainFields: ['module', 'main'],
      conditionNames: ['import', 'require', 'node', 'default', 'types']
    }
  }
}

export default CONFIGURATION
