import { type TextToolsPorts, textToolsRoutes } from '../../Modules/TextTools/index'
import {
  type ChannelHost,
  type ReportFault,
  registerChannels
} from '../../Shared/Ipc/registerChannels'

export interface MainPorts extends TextToolsPorts {
  readonly host: ChannelHost
  readonly reportFault: ReportFault
}

// The main process's composition root: the one place that knows every module.
export function composeMain(ports: MainPorts): void {
  registerChannels(ports.host, [...textToolsRoutes(ports)], ports.reportFault)
}
