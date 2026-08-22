/**
 * Shared wire types of dsh-plugin-manager: the host API serves these shapes
 * and the browser tab renders them. Type-only module — safe for the client
 * bundle's declaration graph.
 */

/** Live loader state of one entry id. */
export interface LiveEntryState {
  /** Whether the composed tree disables the entry (the row itself or an ancestor). */
  disabled: boolean
  /** Coarse cordis fiber phase; `unobserved` when no fiber ever attached. */
  phase: 'pending' | 'loading' | 'active' | 'failed' | 'unloading' | 'unobserved'
}

/** One manageable row: a profile bundle (npm package) or a manual patch insert. */
export interface ManagerItem {
  /** Discriminant: `bundle` rows come from `dsh.profile.bundles`, `entry` rows from the profile patch inserts. */
  kind: 'bundle' | 'entry'
  /** Toggle key: package name for bundles, entry id for manual rows. */
  key: string
  /** Display title: short package name or entry id. */
  title: string
  /** Installed version (bundles only; `''` for entries). */
  version: string
  /** One-line description: bundle package.json description, or the MCP launch summary. */
  description: string
  /** Dependency spec from the profile manifest (`''` for in-box bundles). */
  source: string
  /** True for in-box bundles every surface needs: not toggleable. */
  system: boolean
  /** The package ships a browser half (`dsh.client`). */
  hasClient: boolean
  /** The row(s) mount `@deepseek-ai/dsh-mcp-client` (an MCP server integration). */
  mcp: boolean
  /** Loader entry ids this item controls; a disable writes one override per id. */
  entryIds: string[]
}

/** Full snapshot served by `plugins.list`. */
export interface ManagerSnapshot {
  /** Profile name (directory basename) and absolute directory. */
  profile: { name: string; dir: string }
  /** Every manageable item. */
  items: ManagerItem[]
  /** Live loader state by entry id. */
  live: Record<string, LiveEntryState>
  /** Entry ids currently disabled by the managed block in cordis.patch.yml. */
  managed: string[]
}
