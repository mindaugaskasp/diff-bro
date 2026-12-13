// How wide the sidebar may be dragged: from its designed width, the 56px
// rail and the 256px panel it replaced, to half again. Past that the
// comparison loses more than a longer name gains.
export const SIDEBAR_WIDTH_RANGE = { least: 312, most: 468 } as const
