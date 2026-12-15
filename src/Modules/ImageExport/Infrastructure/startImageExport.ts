import type { Route } from '../../../Shared/Ipc/route'
import { ImageCaptureService } from '../Application/ImageCaptureService'
import { ViewFreezeService } from '../Application/ViewFreezeService'
import type { CapturePorts } from '../Application/Ports/CapturePorts'
import { imageRoutes } from './imageRoutes'

// Pictures of the app's own page. One service for the app: the picture
// last taken is what a copy or a save is of.
export function startImageExport(ports: CapturePorts): { readonly routes: Route[] } {
  return { routes: imageRoutes(new ImageCaptureService(ports), new ViewFreezeService(ports)) }
}
