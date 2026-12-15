// A backstop for memory, and not the limit the person sets: that one is
// in settings, in screen pixels. This sits far enough over it to hold the
// setting's most on a display of three device pixels to one, and is met
// only by a loop that ran away.
export const MAX_STITCH_HEIGHT = 40_000
