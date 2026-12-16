import { channelRequiresSchemas } from '../../../eslint-rules/rules/channelRequiresSchemas.ts'
import { runTypescript } from '../ruleTesters.ts'

const options = [{ adapters: ['src/App/MainProcess/startModules.ts'] }]
const RAW = [{ messageId: 'rawIpc' }]

runTypescript('channel-requires-schema', channelRequiresSchemas, {
  valid: [
    {
      code: 'open.constructor.name; value.toString.length',
      filename: 'src/Modules/LAN/Infrastructure/PeerGateway.ts',
      options
    },
    {
      code: 'legacy.ipcMain.handle(name, listener)',
      filename: '/repo/src/App/MainProcess/startModules.ts',
      options
    },
    {
      code: 'registerChannels(host, routes, reportFault)',
      filename: 'src/App/MainProcess/composeMain.ts',
      options
    },
    {
      code: 'host.listen(name, listener)',
      filename: 'src/Shared/Ipc/registerChannels.ts',
      options
    },
    {
      code: 'emitter.on("ready", start)',
      filename: 'src/Modules/Vault/Infrastructure/watch.ts',
      options
    }
  ],
  invalid: [
    {
      code: "ipcMain.handle('vault:save', save)",
      filename: 'src/Modules/Vault/Infrastructure/SaveHandler.ts',
      options,
      errors: [{ messageId: 'rawIpc', data: { owner: 'ipcMain', method: 'handle' } }]
    },
    {
      code: "electron.ipcMain.on('vault:changed', notify)",
      filename: 'src/Modules/Vault/Infrastructure/SaveHandler.ts',
      options,
      errors: RAW
    },
    {
      code: "ipcRenderer.invoke('vault:save', entry)",
      filename: 'src/App/WindowApi/index.ts',
      options,
      errors: RAW
    },
    {
      code: 'legacy.ipcMain.handle(name, listener)',
      filename: 'src/App/MainProcess/composeMain.ts',
      options,
      errors: RAW
    }
  ]
})
