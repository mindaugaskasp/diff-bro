// Why a file was not served, and what is known of it.
export interface ReadRefusal {
  readonly code: 'not-permitted' | 'unreadable' | 'binary' | 'xlsx'
  readonly name?: string
  readonly path?: string
  readonly message?: string
}
