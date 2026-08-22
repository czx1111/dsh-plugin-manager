/**
 * Typed fetch wrapper over the /plugin-manager/api JSON API (same envelope
 * as dsh-better-sidebar's /sidebar routes).
 */
import type { ManagerSnapshot } from '../model.ts'

/** One wire failure. */
export class ManagerApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

async function call<T>(method: string, payload: Record<string, unknown>): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/plugin-manager/api/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch (error) {
    throw new ManagerApiError('network', error instanceof Error ? error.message : String(error))
  }
  const parsed: { ok?: boolean; value?: unknown; error?: { code?: string; message?: string } } | null
    = await response.json().catch(() => null)
  if (!response.ok || parsed === null || parsed.ok !== true || parsed.value === undefined) {
    throw new ManagerApiError(
      parsed?.error?.code ?? 'http',
      parsed?.error?.message ?? `HTTP ${response.status}`,
    )
  }
  return parsed.value as T
}

/** The plugin-manager API surface. */
export const api = {
  /** Read the full inventory snapshot. */
  list: () => call<ManagerSnapshot>('plugins.list', {}),
  /** Toggle one item; returns the managed id set after the write. */
  toggle: (key: string, disabled: boolean) =>
    call<{ managed: string[] }>('plugin.toggle', { key, disabled }),
}
