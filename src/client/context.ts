/**
 * Structural faces of the client runtime services the browser half consumes.
 * Mirrors the rc.5 runtime contracts (`locale.register(ns, {zh, en})`,
 * `locale.bind(ns)`, `slots.register/inject`) without depending on the
 * monorepo's declaration graph.
 */

/** Translate one dictionary key of the plugin's namespace. */
export type Translate = (key: string) => string

/** The client locale service face. */
export interface LocaleFace {
  /** Register the namespace's dictionaries; returns the disposer. */
  register(ns: string, dicts: { zh: Record<string, string>; en: Record<string, string> }): () => void
  /** Bind a translate function to one namespace. */
  bind(ns: string): Translate
}

/** Registration options the plugins-tab seat accepts (subset of the real options). */
export interface SlotRegisterOptions {
  name: string
  id?: string
  order?: number
  label?: string | (() => string)
  locale?: string
  inject?: () => Record<string, unknown>
}

/** The client slots service face (register returns the disposer). */
export interface SlotsFace {
  register(options: SlotRegisterOptions, component: unknown): () => void
  /**
   * Run a callback for each declaration lifetime of a slot: a no-op while the
   * slot is undeclared, so the tab registration waits for the Plugins section.
   */
  inject(key: string, callback: () => () => void): () => void
}

/** The client plugin context face this plugin's `apply` receives. */
export interface ClientContext {
  effect(fn: () => void | (() => void), label?: string): void
  locale: LocaleFace
  slots: SlotsFace
}
