/**
 * dsh-plugin-manager host half: the /plugin-manager/api JSON API — the plugin
 * and integration inventory (profile bundles + manual patch inserts, joined
 * with live Loader entry state) plus the enable/disable toggle that writes
 * managed `disabled` overrides into the profile's cordis.patch.yml. The
 * launcher watches that file, so a toggle takes effect through the config
 * hot-reload without restarting dsh web. Every route passes the same
 * browser-trust fence as the /api gateway.
 */
import { fileURLToPath } from 'node:url'
import type { HostContext, ManagerHttpRequest } from './host-types.ts'
import { applyToggle, liveStateOf, scanProfile } from './profile.ts'
import { isTrustedApiRequest } from './trust-fence.ts'
import { ManagerError, readJsonBody, requireString, writeError, writeJson, writeOk } from './wire.ts'
import type { ManagerSnapshot } from './model.ts'

/** Plugin identity for cordis.yml rows. */
export const name = 'dsh-plugin-manager'

/** Services required before mounting: the webserver routes, the web runtime's trust list, and the Loader. */
export const inject = ['webServer', 'webRuntime', 'loader']

/** Strip a file URL's trailing separator into a plain directory path. */
function dirOfBaseUrl(baseUrl: string): string {
  const path = fileURLToPath(baseUrl)
  return path.length > 3 ? path.replace(/[\\/]+$/, '') : path
}

/** One API method dispatch table entry. */
type ApiMethod = (payload: unknown) => Promise<unknown> | unknown

/**
 * Plugin body: mount the fenced JSON API.
 * @param ctx - host plugin context (webServer, webRuntime, loader; baseUrl anchors the profile).
 */
export function apply(ctx: HostContext): void {
  if (typeof ctx.baseUrl !== 'string' || ctx.baseUrl === '') {
    throw new ManagerError('config-error', 'ctx.baseUrl is unset — the profile directory anchor is required')
  }
  const profileDir = dirOfBaseUrl(ctx.baseUrl)
  // Read per request from the live service value so the fence tracks the same
  // trust source the /api gateway derives its list from.
  const fence = (req: ManagerHttpRequest): boolean => isTrustedApiRequest(req, ctx.webRuntime.trustedHosts)

  const snapshotOf = async (): Promise<ManagerSnapshot> =>
    scanProfile(profileDir, liveStateOf(ctx.loader))

  const api: Record<string, ApiMethod> = {
    'plugins.list': () => snapshotOf(),
    'plugin.toggle': async (payload) => {
      const key = requireString(payload, 'key')
      const record = payload as { disabled?: unknown } | null
      if (typeof record?.disabled !== 'boolean') {
        throw new ManagerError('bad-request', 'missing or invalid "disabled"')
      }
      const snapshot = await snapshotOf()
      const managed = await applyToggle(profileDir, snapshot, key, record.disabled)
      return { managed }
    },
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/plugin-manager/api',
    handler: async (req, res) => {
      if (!fence(req)) {
        writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden' } })
        return
      }
      if (req.method !== 'POST') {
        writeJson(res, 405, { ok: false, error: { code: 'method-error', message: 'method not allowed' } })
        return
      }
      const pathname = new URL(req.url ?? '/', 'http://dsh.internal').pathname
      const method = pathname.startsWith('/plugin-manager/api/')
        ? pathname.slice('/plugin-manager/api/'.length)
        : undefined
      if (method === undefined || method.includes('/')) {
        writeError(res, new ManagerError('not-found', 'unknown plugin-manager API method', 404))
        return
      }
      try {
        const payload = await readJsonBody(req)
        const handler = api[method]
        if (handler === undefined) {
          throw new ManagerError('not-found', `unknown plugin-manager API method "${method}"`, 404)
        }
        writeOk(res, await handler(payload))
      } catch (error) {
        writeError(res, error)
      }
    },
  }), 'dsh-plugin-manager: /plugin-manager/api routes')
}
