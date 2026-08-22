/**
 * Client half of dsh-plugin-manager: registers the zh/en dictionaries and
 * the 管理 tab into the Plugins settings section (`settings.plugins.tab`,
 * declared at runtime by the in-box ui-settings-plugins shell).
 */
import type { ClientContext } from './context.ts'
import { ManagerTab } from './ManagerTab.tsx'
import { ensureStyle } from './styles.ts'
import { en, zh } from './locales.ts'

/** Locale namespace this plugin owns. */
const NS = 'plugin-manager'

/** Services required before mounting (the runtime's slots and locale). */
export const inject = ['slots', 'locale']

/**
 * Client plugin body.
 * @param ctx - the client cordis context (slots, locale).
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-plugin-manager: dictionaries')

  ensureStyle()

  const t = ctx.locale.bind(NS)
  ctx.slots.inject('settings.plugins.tab', () => ctx.slots.register({
    name: 'settings.plugins.tab',
    id: 'manage',
    order: 20,
    label: () => t('tab'),
    locale: NS,
    inject: () => ({}),
  }, ManagerTab))
}
