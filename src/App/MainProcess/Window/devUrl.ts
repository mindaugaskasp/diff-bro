import { app } from 'electron'

const RENDERER_URL = process.env.ELECTRON_RENDERER_URL

// Set only by npm run dev, and never honoured by a packaged build: the kill
// switch and the navigation block key off it.
export function devUrl(): string | undefined {
  return app.isPackaged ? undefined : RENDERER_URL
}
