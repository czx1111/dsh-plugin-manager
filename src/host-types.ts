/**
 * Structural faces of the cordis services the host half consumes. A
 * third-party plugin resolves outside the DSH monorepo's single cordis
 * instance, so upstream `declare module` augmentations do not reach this
 * package; the members below mirror the runtime shapes this plugin touches.
 * Drift from upstream is contained to this file.
 */

/** The request face route handlers see (structural subset of node's IncomingMessage). */
export interface ManagerHttpRequest {
  url?: string
  method?: string
  headers: Record<string, string | string[] | undefined>
  [Symbol.asyncIterator](): AsyncIterator<string | Uint8Array>
}

/** The response face route handlers write to (structural subset of node's ServerResponse). */
export interface ManagerHttpResponse {
  statusCode: number
  writeHead(status: number, headers?: Record<string, string>): void
  end(body?: string | Uint8Array): void
}

/** One named webserver route (mirror of the host-webserver WebRoute). */
export interface ManagerWebRoute {
  kind: 'exact' | 'prefix'
  path: string
  handler: (req: ManagerHttpRequest, res: ManagerHttpResponse) => void | Promise<void>
}

/** The webServer service face this plugin uses. */
export interface ManagerWebServer {
  register(route: ManagerWebRoute): () => void
}

/** The web runtime service face: the bind-derived trust list the /api gateway fence accepts. */
export interface ManagerWebRuntime {
  trustedHosts: readonly string[]
}

/** One live Loader entry (structural subset of the vendored Loader's Entry). */
export interface LoaderEntryFace {
  /** Full path id (parent-prefixed); patch targets address `options.id`. */
  readonly id: string
  /** True when this entry or any owning parent entry is disabled. */
  readonly disabled: boolean
  options: { id?: string; name?: string; group?: boolean }
  fiber?: { state: number }
}

/** The Loader service face (mirror of `ctx.loader`). */
export interface LoaderFace {
  entries(): Iterable<LoaderEntryFace>
}

/** The host plugin context face this plugin's `apply` receives. */
export interface HostContext {
  /** Config-tree anchor: the profile directory as a file URL (set by the boot). */
  baseUrl: string
  webServer: ManagerWebServer
  webRuntime: ManagerWebRuntime
  loader: LoaderFace
  /** DSH-vendored cordis lifecycle helper: registers a callback whose return disposes it. */
  effect(fn: () => void | (() => void), label?: string): void
}
