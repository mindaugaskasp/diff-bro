// The rows one request may ask for. A viewport and its overscan is under a
// hundred; this leaves headroom without letting a buggy or hostile window
// ask main to read and decode an unbounded slab.
export const MAX_WINDOW_ROWS = 400
