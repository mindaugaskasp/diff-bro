export interface Place {
  readonly moduleName: string
  readonly layer: string
}

const MODULE_PATH = /(?:^|[\\/])src[\\/]Modules[\\/]([^\\/]+)[\\/]([^\\/]+)[\\/]/

export function placeOf(filename: string): Place | undefined {
  const [, moduleName, layer] = MODULE_PATH.exec(filename) ?? []
  return moduleName === undefined || layer === undefined ? undefined : { moduleName, layer }
}
