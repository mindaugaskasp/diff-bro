// What a `monaco-editor/…/<name>.worker?worker` import gives a test. Each
// worker is its own module instance, so a case tells them apart by class.
export default class MonacoWorkerStub {
  public readonly isStandIn = true
}
