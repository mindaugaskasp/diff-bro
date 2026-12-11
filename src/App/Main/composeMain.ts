import {
  type ClipboardModule,
  type ClipboardPorts,
  startClipboard
} from '../../Modules/Clipboard/index'
import { type TextToolsPorts, textToolsRoutes } from '../../Modules/TextTools/index'
import {
  type ChannelHost,
  type ReportFault,
  registerChannels
} from '../../Shared/Ipc/registerChannels'

export interface MainPorts extends TextToolsPorts, ClipboardPorts {
  readonly host: ChannelHost
  readonly reportFault: ReportFault
}

// What a module offers the parts of main that are still legacy.
export interface MainModules {
  readonly clipboard: ClipboardModule
}

// The main process's composition root: the one place that knows every module.
export function composeMain(ports: MainPorts): MainModules {
  const clipboard = startClipboard(ports)
  registerChannels(ports.host, [...textToolsRoutes(ports), ...clipboard.routes], ports.reportFault)
  return { clipboard }
}
