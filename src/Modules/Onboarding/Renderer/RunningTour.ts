export interface RunningTour {
  id: string
  index: number
  // The tab the later steps happen in.
  tabId: string | null
}
