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

// Synchronous safeStorage: deprecated in Electron 45, removed in 46; migration needs a verified read of profiles written by earlier versions.
const SYNC_SAFE_STORAGE: TSESLint.FlatConfig.Config = {
  files: [
    'src/App/MainProcess/Security/isKeychainProtecting.ts',
    'src/App/MainProcess/Sharing/sharing.ts',
    'src/App/MainProcess/Vault/vault.ts'
  ],
  rules: { '@typescript-eslint/no-deprecated': 'off' }
}

// TypeScript comes last, so a block above cannot loosen a TypeScript file.
const CONFIG: TSESLint.FlatConfig.Config[] = [
  ...javascriptConfig,
  ...componentConfig,
  ...environmentConfig,
  ...typescriptConfig,
  SYNC_SAFE_STORAGE,
  NO_JAVASCRIPT
]

export default CONFIG
