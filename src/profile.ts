/**
 * Profile scan and managed-override writer: the read side enumerates every
 * manageable row (profile bundles from `dsh.profile.bundles`, manual patch
 * inserts from the profile's own cordis.patch.yml), and the write side
 * maintains one delimited block of `disabled` overrides at the END of that
 * patch file. Appending at the end is load-bearing: the user layer applies
 * after every bundle layer, and within one patch list a later entry can
 * target a row an earlier entry inserted — so a disable always sees the row
 * it targets. Text surgery only (marker-to-marker replacement) so every
 * other byte of the user's patch file — comments included — stays intact,
 * and the launcher's config hot-reload picks the edit up live.
 */
import { createRequire } from 'node:module'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import * as yaml from 'js-yaml'
import type { LoaderFace } from './host-types.ts'
import type { LiveEntryState, ManagerItem, ManagerSnapshot } from './model.ts'
import { ManagerError } from './wire.ts'

/** Managed-block markers inside the profile cordis.patch.yml. */
const MANAGED_START = '# >>> dsh-plugin-manager >>>'
const MANAGED_END = '# <<< dsh-plugin-manager <<<'

/** In-box bundles every surface needs; never toggleable. */
const SYSTEM_BUNDLES = new Set(['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', '@deepseek-ai/dsh-headless'])

/** The loader entry name every MCP integration rides. */
const MCP_CLIENT_PACKAGE = '@deepseek-ai/dsh-mcp-client'

/** js-yaml schema tolerating `!!js` expression scalars (read as opaque markers; this plugin never writes them). */
const JsExprType = new yaml.Type('tag:yaml.org,2002:js', {
  kind: 'scalar',
  resolve: (data) => typeof data === 'string',
  construct: (data) => ({ __jsExpr: data }),
  predicate: (data): data is { __jsExpr: string } =>
    typeof data === 'object' && data !== null && '__jsExpr' in data,
  represent: (data: object) => (data as { __jsExpr: string }).__jsExpr,
})
const PATCH_SCHEMA = yaml.JSON_SCHEMA.extend(JsExprType)

/** One parsed patch entry (subset of the loader's PatchOptions). */
interface PatchItem { id?: unknown; insert?: unknown }
/** One parsed inserted row (subset of EntryOptions). */
interface InsertRow { id?: unknown; name?: unknown; config?: unknown }

/** Cordis FiberState constants mirrored from the vendored runtime. */
const FIBER_PHASES: Record<number, LiveEntryState['phase']> = {
  0: 'pending',
  1: 'loading',
  2: 'active',
  3: 'failed',
  4: 'unobserved',
  5: 'unloading',
}

/**
 * Read the live entry state from the Loader (the same read the in-box
 * plugin-inventory remote performs).
 * @param loader - the host Loader service.
 * @returns entry id → live state for every non-group entry.
 */
export function liveStateOf(loader: LoaderFace): Map<string, LiveEntryState> {
  const map = new Map<string, LiveEntryState>()
  for (const entry of loader.entries()) {
    if (entry.options.group) continue
    // Keyed by options.id — the raw id patch entries address. Entry.id is the
    // parent-prefixed path (e.g. "entry-0:mcp-honeycomb"), which never
    // matches a patch target.
    const id = entry.options.id
    if (id === undefined || id === '') continue
    const phase = entry.fiber === undefined ? 'unobserved' : FIBER_PHASES[entry.fiber.state] ?? 'unobserved'
    map.set(id, { disabled: entry.disabled, phase })
  }
  return map
}

/** Parse one patch-list YAML document (top-level array; `!!js` tolerated). */
function parsePatchItems(text: string, label: string): PatchItem[] {
  const data: unknown = yaml.load(text, { schema: PATCH_SCHEMA })
  if (data === undefined || data === null) return []
  if (!Array.isArray(data)) {
    throw new Error(`${label}: top level must be a YAML array of loader patch entries`)
  }
  return data as PatchItem[]
}

/** Every inserted row of a patch list, in order. */
function insertRowsOf(items: readonly PatchItem[]): InsertRow[] {
  const rows: InsertRow[] = []
  for (const item of items) {
    if (Array.isArray(item.insert)) rows.push(...(item.insert as InsertRow[]))
  }
  return rows
}

/** Narrow an unknown value to a non-empty string. */
function stringOrNone(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}

/** The profile patch file path. */
export function profilePatchPath(profileDir: string): string {
  return join(profileDir, 'cordis.patch.yml')
}

/** Short display name of a package specifier (`@scope/pkg` → `pkg`, `pkg` → `pkg`). */
function shortName(name: string): string {
  return name.startsWith('@') ? name.slice(name.indexOf('/') + 1) : name
}

/** One-line launch summary of an MCP client row config. */
function summarizeConfig(config: unknown): string {
  if (config === null || typeof config !== 'object') return ''
  const record = config as Record<string, unknown>
  const parts: string[] = []
  const serverName = stringOrNone(record.serverName)
  if (serverName !== undefined) parts.push(serverName)
  const command = stringOrNone(record.command)
  if (command !== undefined) {
    const args = Array.isArray(record.args)
      ? (record.args as unknown[]).filter((arg): arg is string => typeof arg === 'string')
      : []
    parts.push([command, ...args].join(' '))
  }
  const cwd = stringOrNone(record.cwd)
  if (cwd !== undefined) parts.push(`cwd: ${cwd}`)
  return parts.join('  ·  ')
}

/** Read the profile patch text (`''` when the file is absent). */
async function readPatchText(profileDir: string): Promise<string> {
  const path = profilePatchPath(profileDir)
  return existsSync(path) ? readFile(path, 'utf8') : Promise.resolve('')
}

/**
 * The entry ids the managed block currently disables.
 * @param text - the profile patch file text.
 * @returns ids parsed from the managed block (empty when the block is absent).
 */
export function readManagedIds(text: string): string[] {
  const start = text.indexOf(MANAGED_START)
  if (start < 0) return []
  const end = text.indexOf(MANAGED_END, start)
  if (end < 0) return []
  const block = text.slice(start + MANAGED_START.length, end)
  const ids: string[] = []
  for (const match of block.matchAll(/^- id: (.+)$/gm)) {
    const raw = match[1]!.trim()
    let id = raw
    if (raw.startsWith('"')) {
      try { id = JSON.parse(raw) as string } catch { /* keep the raw text */ }
    }
    if (id !== '') ids.push(id)
  }
  return ids
}

/**
 * Scan one profile into a management snapshot.
 * @param profileDir - the profile directory (the config-tree baseUrl).
 * @param live - live loader state by entry id.
 * @returns the snapshot served by `plugins.list`.
 */
export async function scanProfile(
  profileDir: string,
  live: Map<string, LiveEntryState>,
): Promise<ManagerSnapshot> {
  const manifest = JSON.parse(await readFile(join(profileDir, 'package.json'), 'utf8')) as Record<string, unknown>
  const dependencies = (manifest.dependencies ?? {}) as Record<string, string>
  const dsh = manifest.dsh as { profile?: { bundles?: unknown } } | undefined
  const bundleNames = Array.isArray(dsh?.profile?.bundles) ? dsh!.profile!.bundles as unknown[] : []
  const require = createRequire(join(profileDir, 'package.json'))
  const items: ManagerItem[] = []

  for (const entry of bundleNames) {
    if (typeof entry !== 'string') continue
    const item: ManagerItem = {
      kind: 'bundle',
      key: entry,
      title: shortName(entry),
      version: '',
      description: '',
      source: dependencies[entry] ?? '',
      system: SYSTEM_BUNDLES.has(entry),
      hasClient: false,
      mcp: false,
      entryIds: [],
    }
    // An unresolvable bundle fails the boot loudly on its own; the manager
    // still lists the row (bare) so the composition stays visible.
    try {
      const dir = dirname(require.resolve(`${entry}/package.json`))
      const pkg = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8')) as Record<string, unknown>
      item.version = stringOrNone(pkg.version) ?? ''
      item.description = stringOrNone(pkg.description) ?? ''
      const dshSection = pkg.dsh as
        | { client?: unknown; bundle?: { patch?: unknown } }
        | undefined
      item.hasClient = dshSection?.client !== null && typeof dshSection?.client === 'object'
      const patchRel = dshSection?.bundle?.patch
      if (typeof patchRel === 'string') {
        const patchPath = join(dir, patchRel)
        if (existsSync(patchPath)) {
          const rows = insertRowsOf(parsePatchItems(await readFile(patchPath, 'utf8'), patchPath))
          item.entryIds = rows
            .map(row => stringOrNone(row.id))
            .filter((id): id is string => id !== undefined)
          item.mcp = rows.some(row => row.name === MCP_CLIENT_PACKAGE)
        }
      }
    } catch { /* bare row: no version, no entries */ }
    items.push(item)
  }

  const patchText = await readPatchText(profileDir)
  for (const row of insertRowsOf(parsePatchItems(patchText, profilePatchPath(profileDir)))) {
    const id = stringOrNone(row.id)
    if (id === undefined) continue
    items.push({
      kind: 'entry',
      key: id,
      title: id,
      version: '',
      description: summarizeConfig(row.config),
      source: stringOrNone(row.name) ?? '',
      system: false,
      hasClient: false,
      mcp: row.name === MCP_CLIENT_PACKAGE,
      entryIds: [id],
    })
  }

  const liveRecord: Record<string, LiveEntryState> = {}
  for (const item of items) {
    for (const id of item.entryIds) {
      const state = live.get(id)
      if (state !== undefined) liveRecord[id] = state
    }
  }
  return {
    profile: { name: basename(profileDir), dir: profileDir },
    items,
    live: liveRecord,
    managed: readManagedIds(patchText),
  }
}

/**
 * Rewrite the managed block so exactly `ids` are disabled, touching nothing
 * else in the patch file. A standalone `[]` document line (the profile
 * template's empty list) is dropped before the first append — a flow
 * sequence cannot be followed by block-sequence items. Writes a one-file
 * backup beside the patch, then swaps atomically.
 * @param profileDir - the profile directory.
 * @param ids - every entry id the managed block should disable.
 */
export async function writeManagedIds(profileDir: string, ids: readonly string[]): Promise<void> {
  const path = profilePatchPath(profileDir)
  const original = existsSync(path) ? await readFile(path, 'utf8') : '[]\n'
  let text = original
  if (ids.length > 0) {
    const stripped = text.replace(/^[ \t]*\[\][ \t]*\r?$/m, '')
    if (stripped !== text) text = stripped
  }
  const inner = ids.map(id => `- id: ${JSON.stringify(id)}\n  disabled: true\n`).join('')
  const block = `${MANAGED_START}\n${inner}${MANAGED_END}`
  const start = text.indexOf(MANAGED_START)
  if (start >= 0) {
    const end = text.indexOf(MANAGED_END, start)
    if (end < 0) {
      throw new Error(`${path}: managed block start marker without end marker — refusing to rewrite the patch file`)
    }
    text = text.slice(0, start) + block + text.slice(end + MANAGED_END.length)
  } else {
    if (ids.length === 0) return
    if (!text.endsWith('\n')) text += '\n'
    text += `\n${block}\n`
  }
  await writeFile(`${path}.dsh-plugin-manager.bak`, original, 'utf8')
  await writeFile(`${path}.tmp`, text, 'utf8')
  await rename(`${path}.tmp`, path)
}

/**
 * Apply one toggle: find the item by key, then rewrite the managed block so
 * the item's entry ids join (disable) or leave (enable) the disabled set.
 * @param profileDir - the profile directory.
 * @param snapshot - a fresh scan of the same profile.
 * @param key - the item key (`ManagerItem.key`).
 * @param disable - true to disable, false to enable.
 * @returns the managed id set after the write.
 */
export async function applyToggle(
  profileDir: string,
  snapshot: ManagerSnapshot,
  key: string,
  disable: boolean,
): Promise<string[]> {
  const item = snapshot.items.find(candidate => candidate.key === key)
  if (item === undefined) {
    throw new ManagerError('not-found', `unknown item "${key}"`, 404)
  }
  if (item.system) {
    throw new ManagerError('bad-request', `"${key}" is a system bundle and cannot be toggled`)
  }
  if (item.entryIds.length === 0) {
    throw new ManagerError('bad-request', `"${key}" declares no toggleable entries`)
  }
  const current = new Set(snapshot.managed)
  for (const id of item.entryIds) {
    if (disable) current.add(id)
    else current.delete(id)
  }
  const next = [...current].sort()
  await writeManagedIds(profileDir, next)
  return next
}
