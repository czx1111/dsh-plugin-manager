/** zh/en dictionaries of the plugin-manager tab (namespace `plugin-manager`). */

/** Dictionary keys owned by this plugin. */
export type ManagerKey =
  | 'tab'
  | 'heading'
  | 'intro'
  | 'profile'
  | 'search'
  | 'sectionBundles'
  | 'sectionEntries'
  | 'empty'
  | 'emptySearch'
  | 'loading'
  | 'error'
  | 'retry'
  | 'badgeUi'
  | 'badgeMcp'
  | 'badgeSystem'
  | 'entryRows'
  | 'enabled'
  | 'disabled'
  | 'phaseActive'
  | 'phaseLoading'
  | 'phasePending'
  | 'phaseFailed'
  | 'phaseUnloading'
  | 'phaseUnobserved'
  | 'switchOn'
  | 'switchOff'
  | 'pending'
  | 'saveFailed'
  | 'liveNote'
  | 'cliNote'

/** Chinese dictionary. */
export const zh: Record<ManagerKey, string> = {
  tab: '管理',
  heading: '插件与集成管理',
  intro: '统一开关本 profile 的插件（bundle）与手动配置的 MCP 集成。开关写入 cordis.patch.yml 的受管理区块，经配置热重载即时生效。',
  profile: 'Profile',
  search: '搜索插件 / 条目…',
  sectionBundles: '已安装插件',
  sectionEntries: '手动集成条目',
  empty: '本 profile 没有可管理的插件或条目。',
  emptySearch: '没有匹配的结果。',
  loading: '加载中…',
  error: '读取失败',
  retry: '重试',
  badgeUi: 'UI',
  badgeMcp: 'MCP',
  badgeSystem: '系统',
  entryRows: '个条目',
  enabled: '已启用',
  disabled: '已禁用',
  phaseActive: '运行中',
  phaseLoading: '加载中',
  phasePending: '等待中',
  phaseFailed: '加载失败',
  phaseUnloading: '卸载中',
  phaseUnobserved: '未挂载',
  switchOn: '已启用（点击禁用）',
  switchOff: '已禁用（点击启用）',
  pending: '生效中…',
  saveFailed: '操作失败',
  liveNote: '开关改动经配置热重载即时生效；若状态长时间停留在「生效中」，重启 dsh web 后生效。',
  cliNote: '安装/卸载走命令行：dsh plugin --profile <名称> add <包> / dsh plugin --profile <名称> remove <包>',
}

/** English dictionary. */
export const en: Record<ManagerKey, string> = {
  tab: 'Manage',
  heading: 'Plugin & integration manager',
  intro: 'Toggle profile bundles and manually configured MCP integrations in one place. Switches write managed overrides into cordis.patch.yml and apply live through config hot-reload.',
  profile: 'Profile',
  search: 'Search plugins / entries…',
  sectionBundles: 'Installed plugins',
  sectionEntries: 'Manual integrations',
  empty: 'No manageable plugins or entries in this profile.',
  emptySearch: 'No matching results.',
  loading: 'Loading…',
  error: 'Failed to load',
  retry: 'Retry',
  badgeUi: 'UI',
  badgeMcp: 'MCP',
  badgeSystem: 'System',
  entryRows: 'entries',
  enabled: 'Enabled',
  disabled: 'Disabled',
  phaseActive: 'Active',
  phaseLoading: 'Loading',
  phasePending: 'Pending',
  phaseFailed: 'Failed',
  phaseUnloading: 'Unloading',
  phaseUnobserved: 'Unmounted',
  switchOn: 'Enabled (click to disable)',
  switchOff: 'Disabled (click to enable)',
  pending: 'Applying…',
  saveFailed: 'Operation failed',
  liveNote: 'Switches apply live via config hot-reload; if a row stays "Applying" for long, restart dsh web.',
  cliNote: 'Install/uninstall via CLI: dsh plugin --profile <name> add <pkg> / dsh plugin --profile <name> remove <pkg>',
}
