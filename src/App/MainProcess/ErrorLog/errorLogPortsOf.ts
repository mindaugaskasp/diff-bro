import type { ErrorLogPorts } from '../../../Modules/ErrorLog/index'
import { appendLog } from './appendLog'
import { chooseLogFolder } from './chooseLogFolder'
import { clearLogs } from './clearLogs'
import { currentLog } from './currentLog'
import { defaultLogFolder } from './defaultLogFolder'
import { logFolder } from './logFolder'
import { resetLogFolder } from './resetLogFolder'
import { revealLog } from './revealLog'

// The local log, kept by the App shell.
export function errorLogPortsOf(): ErrorLogPorts {
  return {
    append: appendLog,
    currentLog,
    clear: clearLogs,
    reveal: revealLog,
    folder: () => ({ dir: logFolder(), isDefault: logFolder() === defaultLogFolder() }),
    chooseFolder: chooseLogFolder,
    resetFolder: (): string => {
      resetLogFolder()
      return logFolder()
    }
  }
}
