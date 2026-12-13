import { describe, expect, it } from 'vitest'
import {
  catalogueKeys,
  dottedLiteralsIn,
  dynamicKeyLines,
  keysUsedIn
} from '../../scripts/lib/i18nKeys.mjs'

describe('keysUsedIn', () => {
  it('finds t() in script and $t() in a template', () => {
    const source = `
      const a = t('menu.file.save')
      <span>{{ $t('common.cancel') }}</span>
    `
    expect(keysUsedIn(source)).toEqual(['common.cancel', 'menu.file.save'])
  })

  it('finds a key passed with interpolation arguments', () => {
    expect(keysUsedIn(`t('reportIssue.leavesApp', { url: BASE })`)).toEqual([
      'reportIssue.leavesApp'
    ])
  })

  it('accepts double quotes, which templates use for attributes', () => {
    expect(keysUsedIn(`:aria-label="$t('settings.language.label')"`)).toEqual([
      'settings.language.label'
    ])
  })

  it('reports each key once however often it is used', () => {
    expect(keysUsedIn(`t('common.cancel'); t('common.cancel')`)).toEqual(['common.cancel'])
  })

  // The guard's named blind spot: a template-literal key cannot be resolved statically.
  it('does not mistake a template literal for a key', () => {
    expect(keysUsedIn('t(`menu.${id}`)')).toEqual([])
  })

  it('ignores a bare t( with a variable, which is not a literal key', () => {
    expect(keysUsedIn('t(someKey)')).toEqual([])
  })

  // utils/ cannot call t(), so it hands a key ID over on a `*Key` property.
  it('reads a bound :keypath as an expression, not a key', () => {
    expect(keysUsedIn('<i18n-t :keypath="keys.bodyKey" tag="span">')).toEqual([])
  })

  it('counts a *Key property holding a literal as a use', () => {
    expect(keysUsedIn(`{ keys: 'X', labelKey: 'shortcuts.openLeft' }`)).toEqual([
      'shortcuts.openLeft'
    ])
    expect(keysUsedIn(`titleKey: 'export.html'`)).toEqual(['export.html'])
  })

  it('ignores a *Key property whose value is not a dotted path', () => {
    expect(keysUsedIn(`sortKey: 'name'`)).toEqual([])
    expect(keysUsedIn(`storeKey: 'diffbro.vault'`)).toEqual(['diffbro.vault'])
  })

  it('is not fooled by an identifier ending in t', () => {
    expect(keysUsedIn(`format('a.b'); await import('x.y'); split('c.d')`)).toEqual([])
  })
})

describe('dynamicKeyLines', () => {
  it('reports a template-literal key so the blind spot is visible', () => {
    const found = dynamicKeyLines('const x = 1\nt(`menu.${id}`)\n')
    expect(found).toEqual([{ line: 2, text: 't(`menu.${id}`)' }])
  })

  it('is empty when every key is a literal', () => {
    expect(dynamicKeyLines(`t('a.b')`)).toEqual([])
  })

  it('reports a key passed as a variable, not just a template literal', () => {
    expect(dynamicKeyLines('t(spec.titleKey)')).toEqual([{ line: 1, text: 't(spec.titleKey)' }])
    expect(dynamicKeyLines('$t(someKey)')).toEqual([{ line: 1, text: '$t(someKey)' }])
  })

  // A JSDoc line describing `t(key, args)` was once reported as a call site.
  it('ignores comment lines', () => {
    expect(dynamicKeyLines(' * A bare `t(key, args)` over the catalogue')).toEqual([])
    expect(dynamicKeyLines('// t(whatever) explained here')).toEqual([])
    expect(dynamicKeyLines('/* t(x) */')).toEqual([])
  })
})

// An error code mapped to a key holds the key as a plain value, neither a t() argument nor a *Key.
describe('dottedLiteralsIn', () => {
  it('finds a dotted string literal used as a value', () => {
    expect(dottedLiteralsIn(`{ 'not-for-you': 'shareErrors.notForYou' }`)).toContain(
      'shareErrors.notForYou'
    )
  })

  it('ignores a single-segment string', () => {
    expect(dottedLiteralsIn(`const a = 'plain'`)).toEqual([])
  })

  // Generous on purpose: the caller intersects these with the real catalogue.
  it('returns candidates, leaving the catalogue to decide', () => {
    expect(dottedLiteralsIn(`import x from './a.json'`)).toContain('./a.json')
  })
})

describe('catalogueKeys', () => {
  it('flattens nested groups into dotted paths', () => {
    expect(catalogueKeys({ menu: { file: { title: 'File' } }, a: 'A' })).toEqual([
      'a',
      'menu.file.title'
    ])
  })

  it('is empty for an empty catalogue', () => {
    expect(catalogueKeys({})).toEqual([])
  })
})
