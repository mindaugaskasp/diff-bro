import type { TSESLint } from '@typescript-eslint/utils'
import { componentConfig } from './eslint-rules/config/componentConfig.ts'
import { environmentConfig } from './eslint-rules/config/environmentConfig.ts'
import { javascriptConfig } from './eslint-rules/config/javascriptConfig.ts'
import { typescriptConfig } from './eslint-rules/config/typescriptConfig.ts'

const NO_JAVASCRIPT: TSESLint.FlatConfig.Config = {
  files: ['{src,tests,scripts}/**/*.{js,mjs,cjs,jsx}'],
  linterOptions: { noInlineConfig: true },
  rules: {
    'no-restricted-syntax': [
      'error',
      {
        selector: 'Program',
        message: 'src/, tests/ and scripts/ are TypeScript: write this file as .ts.'
      }
    ]
  }
}

// TypeScript comes last, so a block above cannot loosen a TypeScript file.
const CONFIG: TSESLint.FlatConfig.Config[] = [
  ...javascriptConfig,
  ...componentConfig,
  ...environmentConfig,
  ...typescriptConfig,
  NO_JAVASCRIPT
]

export default CONFIG
