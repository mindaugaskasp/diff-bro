const QUESTION = ['is', 'has', 'can', 'should', 'will', 'may']
const PLAIN = { leadingUnderscore: 'forbid', trailingUnderscore: 'forbid' }

export const NAMING_CONVENTION = [
  { selector: ['class', 'interface', 'typeAlias'], format: ['PascalCase'], ...PLAIN },
  {
    selector: 'interface',
    format: ['PascalCase'],
    custom: { regex: '^I[A-Z]', match: false },
    ...PLAIN
  },
  { selector: 'class', format: ['PascalCase'], custom: { regex: 'Impl$', match: false }, ...PLAIN },
  { selector: 'typeParameter', format: ['PascalCase'], custom: { regex: '^T[A-Z]', match: true } },
  {
    selector: ['function', 'classMethod', 'typeMethod', 'objectLiteralMethod', 'parameter'],
    format: ['camelCase'],
    ...PLAIN
  },
  // noUnusedParameters accepts an unused parameter only behind an underscore.
  {
    selector: 'parameter',
    modifiers: ['unused'],
    format: ['camelCase'],
    leadingUnderscore: 'require',
    trailingUnderscore: 'forbid'
  },
  { selector: 'variable', format: ['camelCase'], ...PLAIN },
  { selector: 'variable', modifiers: ['const', 'global'], format: ['UPPER_CASE', 'camelCase'] },
  {
    selector: 'variable',
    modifiers: ['const'],
    filter: { regex: 'Schema$', match: true },
    format: ['PascalCase']
  },
  { selector: 'import', format: ['camelCase', 'PascalCase'] },
  {
    selector: ['variable', 'parameter', 'classProperty', 'typeProperty', 'parameterProperty'],
    types: ['boolean'],
    // D39: Result's discriminant is `ok`, the word every existing handler uses.
    filter: { regex: '^ok$', match: false },
    format: ['PascalCase'],
    prefix: QUESTION,
    ...PLAIN
  }
]
