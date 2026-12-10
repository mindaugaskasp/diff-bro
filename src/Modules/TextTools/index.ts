import type { Route } from '../../Shared/Ipc/route'
import { type HashText, hashTextRoute } from './Infrastructure/hashTextRoute'

export interface TextToolsPorts {
  readonly hashText: HashText
}

export function textToolsRoutes(ports: TextToolsPorts): Route[] {
  return [hashTextRoute(ports.hashText)]
}
