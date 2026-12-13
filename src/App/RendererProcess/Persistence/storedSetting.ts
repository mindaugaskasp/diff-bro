import { storedJson } from './storedJson'

// One field of the settings file, read without the settings store.
export function storedSetting(field: string): unknown {
  const settings = storedJson('settings')
  return typeof settings === 'object' && settings !== null
    ? Reflect.get(settings, field)
    : undefined
}
