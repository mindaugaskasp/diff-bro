// Past this a text file is compared streamed, indexed by line and read a
// window at a time, and not loaded whole into an editor. Three times the
// soft prompt: an editor's model costs several times the file's own size.
export const STREAM_THRESHOLD_BYTES = 32 * 1024 * 1024
