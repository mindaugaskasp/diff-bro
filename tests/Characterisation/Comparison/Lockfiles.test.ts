import { describe, expect, it } from 'vitest'
import {
  LOCK_NAMES,
  type Lock,
  type LockPackage,
  lockKindOf,
  lockPairOf,
  parsedLock,
  splitPackageKey
} from './lockSubject'

const byName = (lock: Lock | null): Record<string, LockPackage> =>
  Object.fromEntries((lock?.packages ?? []).map((entry) => [entry.name, entry]))

const pinsOf = (lock: Lock | null): string[] =>
  (lock?.packages ?? []).map((entry) => `${entry.name}@${entry.version}`)

const NPM_V3 = JSON.stringify({
  name: 'app',
  lockfileVersion: 3,
  packages: {
    '': { name: 'app', dependencies: { vue: '^3.4.0' }, devDependencies: { vitest: '^4.0.0' } },
    'node_modules/vue': { version: '3.4.21', resolved: 'https://r/vue.tgz', license: 'MIT' },
    'node_modules/vitest': { version: '4.1.10', dev: true },
    'node_modules/@vue/shared': { version: '3.4.21' }
  }
})

const PNPM = [
  'lockfileVersion: 9',
  'importers:',
  '  .:',
  '    dependencies:',
  '      vue: { specifier: ^3.4.0, version: 3.4.21 }',
  '    devDependencies:',
  '      vitest: { specifier: ^4, version: 4.1.10 }',
  'packages:',
  "  'vue@3.4.21(typescript@5.4.0)': {}",
  "  '@vue/shared@3.4.21': {}",
  '  /vitest@4.1.10: {}',
  '  nokey: {}'
].join('\n')

describe('which files are lockfiles', () => {
  it('is decided by the file name alone, whatever folder or case it is in', () => {
    expect(LOCK_NAMES).toEqual([
      { name: 'package-lock.json', kind: 'npm' },
      { name: 'npm-shrinkwrap.json', kind: 'npm' },
      { name: 'pnpm-lock.yaml', kind: 'pnpm' },
      { name: 'yarn.lock', kind: 'yarn' },
      { name: 'go.sum', kind: 'go' },
      { name: 'composer.lock', kind: 'composer' }
    ])
    expect(lockKindOf('/repo/Package-Lock.json')).toBe('npm')
    expect(lockKindOf('C:\\repo\\yarn.lock')).toBe('yarn')
    expect(lockKindOf('package.json')).toBeNull()
    expect(lockKindOf(undefined)).toBeNull()
  })

  it('reads nothing from a file that is not one, does not parse, or holds no package', () => {
    expect(parsedLock(NPM_V3, 'notes.json')).toBeNull()
    expect(parsedLock('{not json', 'package-lock.json')).toBeNull()
    expect(parsedLock(7, 'package-lock.json')).toBeNull()
    expect(parsedLock('{"packages":{"":{}}}', 'package-lock.json')).toBeNull()
    expect(parsedLock('null', 'package-lock.json')).toBeNull()
    expect(parsedLock('{}', 'composer.lock')).toBeNull()
  })

  it('reads fifty thousand packages at most, and says when it held more', () => {
    const lines = Array.from(
      { length: 50_001 },
      (_unused, line) => `m${line.toString()} v1.0.0 h1:x`
    )
    const lock = parsedLock(lines.join('\n'), 'go.sum')
    expect(lock?.packages).toHaveLength(50_000)
    expect(lock?.isTruncated).toBe(true)
    expect(parsedLock(lines.slice(0, 2).join('\n'), 'go.sum')?.isTruncated).toBe(false)
  })
})

describe('a package-lock.json', () => {
  it('lists every package under its own name, not the path it was hoisted to', () => {
    const lock = parsedLock(NPM_V3, 'package-lock.json')
    expect(lock).toMatchObject({ kind: 'npm', hasDirectSplit: true })
    expect(pinsOf(lock)).toEqual(['vue@3.4.21', 'vitest@4.1.10', '@vue/shared@3.4.21'])
    expect(byName(lock)['vue']).toEqual({
      name: 'vue',
      version: '3.4.21',
      isDirect: true,
      isDev: false,
      license: 'MIT',
      resolved: 'https://r/vue.tgz'
    })
  })

  it('marks what the root manifest asked for as direct, dev and optional included', () => {
    const lock = parsedLock(
      JSON.stringify({
        packages: {
          '': { optionalDependencies: { fsevents: '*' }, devDependencies: { vitest: '*' } },
          'node_modules/fsevents': { version: '2.3.3' },
          'node_modules/vitest': { version: '4.1.10', dev: true },
          'node_modules/tinypool': { version: '1.0.0', dev: 'yes', license: ['MIT'], resolved: 7 }
        }
      }),
      'npm-shrinkwrap.json'
    )
    expect(byName(lock)['fsevents']?.isDirect).toBe(true)
    expect(byName(lock)['vitest']).toMatchObject({ isDirect: true, isDev: true })
    expect(byName(lock)['tinypool']).toMatchObject({
      isDirect: false,
      isDev: false,
      license: '',
      resolved: ''
    })
  })

  it('marks only the root copy of a package installed twice as direct', () => {
    const lock = parsedLock(
      JSON.stringify({
        packages: {
          '': { dependencies: { globals: '^14.0.0' } },
          'node_modules/globals': { version: '14.0.0' },
          'node_modules/eslint/node_modules/globals': { version: '11.12.0' }
        }
      }),
      'package-lock.json'
    )
    expect(lock?.packages.map((entry) => [entry.version, entry.isDirect])).toEqual([
      ['14.0.0', true],
      ['11.12.0', false]
    ])
  })

  it('passes over the root, a workspace link, and an entry with no version or no node_modules path', () => {
    const lock = parsedLock(
      JSON.stringify({
        packages: {
          '': { version: '1.0.0' },
          'node_modules/linked': { link: true, version: '1.0.0' },
          'node_modules/versionless': {},
          'packages/workspace': { version: '1.0.0' },
          'node_modules/kept': { version: '2.0.0' }
        }
      }),
      'package-lock.json'
    )
    expect(pinsOf(lock)).toEqual(['kept@2.0.0'])
  })

  it('walks the nested tree of a version 1 file, and claims no direct split for it', () => {
    const lock = parsedLock(
      JSON.stringify({
        lockfileVersion: 1,
        dependencies: {
          vue: {
            version: '2.7.0',
            resolved: 'https://r/vue.tgz',
            dependencies: { csstype: { version: '3.1.0', dev: true }, broken: {} }
          }
        }
      }),
      'package-lock.json'
    )
    expect(lock?.hasDirectSplit).toBe(false)
    expect(lock?.packages).toEqual([
      {
        name: 'vue',
        version: '2.7.0',
        isDirect: false,
        isDev: false,
        license: '',
        resolved: 'https://r/vue.tgz'
      },
      { name: 'csstype', version: '3.1.0', isDirect: false, isDev: true, license: '', resolved: '' }
    ])
  })
})

describe('a pnpm-lock.yaml', () => {
  it('reads `name@version` keys, and takes what the importers asked for as direct', () => {
    const lock = parsedLock(PNPM, 'pnpm-lock.yaml')
    expect(lock).toMatchObject({ kind: 'pnpm', hasDirectSplit: true })
    expect(lock?.packages).toEqual([
      { name: 'vue', version: '3.4.21', isDirect: true, isDev: false, license: '', resolved: '' },
      {
        name: '@vue/shared',
        version: '3.4.21',
        isDirect: false,
        isDev: false,
        license: '',
        resolved: ''
      },
      { name: 'vitest', version: '4.1.10', isDirect: true, isDev: true, license: '', resolved: '' }
    ])
  })

  it('splits a key at its last @, so a scoped name keeps its own, and drops a peer suffix', () => {
    expect(splitPackageKey('@vue/shared@3.4.21')).toEqual({
      name: '@vue/shared',
      version: '3.4.21'
    })
    expect(splitPackageKey('/vue@3.4.21(typescript@5.4.0)')).toEqual({
      name: 'vue',
      version: '3.4.21'
    })
    expect(splitPackageKey('@scope/only')).toBeNull()
    expect(splitPackageKey('noversion')).toBeNull()
    expect(splitPackageKey('trailing@')).toBeNull()
  })

  it('reads nothing from a file with no packages, or one that is an alias bomb', () => {
    expect(parsedLock('lockfileVersion: 9', 'pnpm-lock.yaml')).toBeNull()
    const bomb = [
      'a: &a [x, x, x, x, x, x, x, x, x, x, x]',
      'b: &b [*a, *a, *a, *a, *a, *a, *a, *a, *a, *a, *a]',
      'packages: [*b, *b, *b, *b, *b, *b, *b, *b, *b, *b, *b]'
    ].join('\n')
    expect(parsedLock(bomb, 'pnpm-lock.yaml')).toBeNull()
  })
})

describe('a yarn.lock', () => {
  it('reads each block as the package its first spec names, at its resolved version', () => {
    const text = [
      '# yarn lockfile v1',
      '',
      '"@vue/shared@3.4.21", "@vue/shared@^3.4.0":',
      '  version "3.4.21"',
      '  resolved "https://r/shared.tgz"',
      '',
      'lodash@^4.0.0, lodash@^4.17.0:',
      '  version 4.17.21',
      '  dependencies:',
      '    version "9.9.9"',
      ''
    ].join('\n')
    const lock = parsedLock(text, 'yarn.lock')
    expect(lock).toMatchObject({ kind: 'yarn', hasDirectSplit: false })
    expect(pinsOf(lock)).toEqual(['@vue/shared@3.4.21', 'lodash@4.17.21'])
  })

  it('reads nothing from text with no block', () => {
    expect(parsedLock('# yarn lockfile v1\n', 'yarn.lock')).toBeNull()
  })
})

describe('a go.sum', () => {
  it('reads each module once: its zip line and its go.mod line are one module', () => {
    const text = [
      'github.com/a/b v1.2.3 h1:abc=',
      'github.com/a/b v1.2.3/go.mod h1:def=',
      'golang.org/x/net v0.20.0/go.mod h1:ghi=',
      'not-a-module latest',
      ''
    ].join('\n')
    const lock = parsedLock(text, 'go.sum')
    expect(lock).toMatchObject({ kind: 'go', hasDirectSplit: false })
    expect(pinsOf(lock)).toEqual(['github.com/a/b@v1.2.3', 'golang.org/x/net@v0.20.0'])
  })
})

describe('a composer.lock', () => {
  it('reads production and dev packages, with a licence list joined and the dist url', () => {
    const lock = parsedLock(
      JSON.stringify({
        packages: [
          {
            name: 'monolog/monolog',
            version: 'v3.5.0',
            license: ['MIT', 7, 'BSD'],
            dist: { url: 'https://d/m.zip' }
          },
          { name: 'no/version' },
          { version: '1.0.0' }
        ],
        'packages-dev': [{ name: 'phpunit/phpunit', version: 'dev-main', license: 'BSD-3-Clause' }]
      }),
      'composer.lock'
    )
    expect(lock).toMatchObject({ kind: 'composer', hasDirectSplit: false })
    expect(lock?.packages).toEqual([
      {
        name: 'monolog/monolog',
        version: 'v3.5.0',
        isDirect: false,
        isDev: false,
        license: 'MIT, BSD',
        resolved: 'https://d/m.zip'
      },
      {
        name: 'phpunit/phpunit',
        version: 'dev-main',
        isDirect: false,
        isDev: true,
        license: 'BSD-3-Clause',
        resolved: ''
      }
    ])
  })

  it('reads a file with only dev packages', () => {
    const text = JSON.stringify({ 'packages-dev': [{ name: 'a/b', version: '1.0.0' }] })
    expect(pinsOf(parsedLock(text, 'composer.lock'))).toEqual(['a/b@1.0.0'])
  })
})

describe('two sides as a pair of lockfiles', () => {
  const npm = { name: 'package-lock.json', content: NPM_V3 }
  const sum = { name: 'go.sum', content: 'github.com/a/b v1.2.3 h1:abc=' }

  it('is a pair when both parse and are of one ecosystem', () => {
    expect(lockPairOf(npm, { ...npm, name: '/other/npm-shrinkwrap.json' })).toMatchObject({
      left: { kind: 'npm' },
      right: { kind: 'npm' }
    })
  })

  it('is nothing for two ecosystems, a side that is no lockfile, or a side that is missing', () => {
    expect(lockPairOf(npm, sum)).toBeNull()
    expect(lockPairOf(npm, { name: 'notes.txt', content: 'x' })).toBeNull()
    expect(lockPairOf(npm, null)).toBeNull()
    expect(lockPairOf(null, null)).toBeNull()
  })
})
