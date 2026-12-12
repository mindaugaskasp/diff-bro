// The vault store is TypeScript and asks main through sealText and openText.
// The legacy tests of the stores around it still script the bridge under its
// old names, so a bridge that has only those answers the new ones through
// them. This goes when the last legacy store that seals is converted.
type Bridge = Record<string, unknown>
type Asked = (...given: readonly unknown[]) => unknown

const isBridge = (given: unknown): given is Bridge => typeof given === 'object' && given !== null

function answerOf(answer: unknown): Bridge {
  return isBridge(answer) && 'error' in answer
    ? { ok: false, error: answer['error'] }
    : { ok: true, value: answer }
}

// The old name is looked up when it is called, so a test that swaps it later
// is still the one that answers.
const ADAPTERS: Record<string, (bridge: Bridge) => (request: Bridge) => Promise<Bridge>> = {
  sealText:
    (bridge) =>
    async ({ plaintext, aad }) =>
      answerOf(await (bridge['vaultEncrypt'] as Asked)(plaintext, aad)),
  openText:
    (bridge) =>
    async ({ box, aad }) =>
      answerOf(await (bridge['vaultDecrypt'] as Asked)(box, aad))
}

function withVaultBridge(bridge: Bridge): Bridge {
  return new Proxy(bridge, {
    get(target, name, receiver): unknown {
      const adapter = typeof name === 'string' && !(name in target) ? ADAPTERS[name] : undefined
      return adapter ? adapter(target) : Reflect.get(target, name, receiver)
    }
  })
}

const held: { bridge: unknown } = { bridge: undefined }

if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'api', {
    configurable: true,
    get: () => held.bridge,
    set: (bridge: unknown) => {
      held.bridge = isBridge(bridge) ? withVaultBridge(bridge) : bridge
    }
  })
}
