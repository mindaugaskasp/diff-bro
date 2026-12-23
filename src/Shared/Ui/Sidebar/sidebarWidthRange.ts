// How wide the sidebar may be dragged. It opens at its designed width, the
// 56px rail and the 256px panel it replaced; it narrows by 100px for a
// narrow window and widens to half again. Past that the comparison loses
// more than a longer name gains.
export const SIDEBAR_WIDTH_RANGE = { least: 212, designed: 312, most: 468 } as const
