import { noKeyMaterialInContract } from '../../../eslint-rules/rules/noKeyMaterialInContract.ts'
import { runTypescript } from '../ruleTesters.ts'

const CONTRACT_FILE = 'src/Modules/Sharing/Contract/SealChannel.ts'
const KEY = [{ messageId: 'keyInContract' }]

runTypescript('no-key-material-in-contract', noKeyMaterialInContract, {
  valid: [
    { code: 'export type Fingerprint = string', filename: CONTRACT_FILE },
    {
      code: "import type { KeyMaterial } from '../../../Shared/Kernel/KeyMaterial'\nexport type Sealer = (key: KeyMaterial) => void",
      filename: 'src/Modules/Sharing/Domain/Sealer.ts'
    }
  ],
  invalid: [
    {
      code: "import type { KeyMaterial } from '../../../Shared/Kernel/KeyMaterial'\nexport type Request = { key: KeyMaterial }",
      filename: CONTRACT_FILE,
      errors: [...KEY, ...KEY]
    },
    { code: 'export type Wrapped = Readonly<KeyMaterial>', filename: CONTRACT_FILE, errors: KEY }
  ]
})
