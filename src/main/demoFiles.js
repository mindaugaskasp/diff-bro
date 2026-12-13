import { ipcMain } from 'electron'
import { demoPayloads } from '../Modules/Onboarding/index'

export function registerDemoIpc() {
  ipcMain.handle('demo:files', () => demoPayloads())
}
