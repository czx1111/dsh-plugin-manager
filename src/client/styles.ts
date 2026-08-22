/**
 * One idempotent <style> tag for the manager tab, using the DSW theme
 * aliases the web shell defines (with neutral fallbacks). Injected from a JS
 * string so the browser bundle needs no CSS pipeline.
 */

/** The tab's stylesheet (class prefix `dpm-`). */
const CSS = `
.dpm-root { display: flex; flex-direction: column; gap: 14px; font-size: 13px; color: var(--dsw-alias-label-primary); }
.dpm-title { margin: 0; font-size: 15px; font-weight: 600; }
.dpm-intro { margin: 0; color: var(--dsw-alias-label-tertiary); line-height: 1.6; }
.dpm-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; color: var(--dsw-alias-label-secondary); }
.dpm-chip { border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; padding: 2px 10px; font-size: 12px; }
.dpm-path { font-size: 11px; color: var(--dsw-alias-label-tertiary); overflow-wrap: anywhere; }
.dpm-search { display: flex; align-items: center; gap: 8px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px; padding: 6px 10px; background: var(--dsw-alias-bg-layer-1); }
.dpm-search input { flex: 1; border: none; outline: none; background: transparent; color: inherit; font: inherit; }
.dpm-sec-head { display: flex; align-items: baseline; gap: 8px; }
.dpm-sec-head h4 { margin: 0; font-size: 13px; font-weight: 600; }
.dpm-badge { border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; padding: 0 8px; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.dpm-cards { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.dpm-card { display: flex; align-items: center; justify-content: space-between; gap: 12px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px; padding: 10px 14px; background: var(--dsw-alias-bg-layer-1); }
.dpm-card[data-off='true'] { opacity: 0.62; }
.dpm-card[data-pending='true'] { border-color: var(--dsw-alias-state-business-primary); }
.dpm-main { display: flex; flex-direction: column; gap: 4px; min-width: 0; flex: 1; }
.dpm-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dpm-name { font-weight: 600; overflow-wrap: anywhere; }
.dpm-ver { font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.dpm-tag { font-size: 10px; line-height: 1; padding: 3px 6px; border-radius: 6px; border: 1px solid transparent; }
.dpm-tag[data-kind='ui'] { color: var(--dsw-alias-state-business-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 40%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent); }
.dpm-tag[data-kind='mcp'] { color: #b48ce8; border-color: color-mix(in srgb, #b48ce8 40%, transparent); background: color-mix(in srgb, #b48ce8 10%, transparent); }
.dpm-tag[data-kind='sys'] { color: var(--dsw-alias-label-tertiary); border-color: var(--dsw-alias-border-l2); }
.dpm-desc { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
.dpm-sub { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.dpm-sub code { font-size: 11px; overflow-wrap: anywhere; }
.dpm-side { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; flex-shrink: 0; }
.dpm-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; background: var(--dsw-alias-label-tertiary); }
.dpm-dot[data-phase='active'] { background: var(--dsw-alias-state-success-primary); }
.dpm-dot[data-phase='failed'] { background: var(--dsw-alias-state-error-primary); }
.dpm-dot[data-phase='loading'], .dpm-dot[data-phase='pending'], .dpm-dot[data-phase='unloading'] { background: #e0b34c; }
.dpm-dot[data-phase='unobserved'] { background: transparent; border: 1px solid var(--dsw-alias-label-tertiary); }
.dpm-dot[data-off='true'] { background: transparent; border: 1px solid var(--dsw-alias-border-l2); }
.dpm-switch { position: relative; width: 34px; height: 20px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-3); cursor: pointer; padding: 0; transition: background 0.15s ease, border-color 0.15s ease; }
.dpm-switch[aria-checked='true'] { background: var(--dsw-alias-state-success-primary); border-color: var(--dsw-alias-state-success-primary); }
.dpm-switch:disabled { cursor: default; opacity: 0.55; }
.dpm-switch:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.dpm-knob { position: absolute; top: 1px; left: 1px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform 0.15s ease; box-shadow: 0 1px 2px rgb(0 0 0 / 0.3); }
.dpm-switch[aria-checked='true'] .dpm-knob { transform: translateX(14px); }
.dpm-pending { font-size: 11px; color: var(--dsw-alias-state-business-primary); }
.dpm-status { color: var(--dsw-alias-label-tertiary); }
.dpm-failure { border: 1px solid var(--dsw-alias-state-error-primary); border-radius: 10px; padding: 8px 12px; color: var(--dsw-alias-state-error-primary); display: flex; align-items: center; gap: 10px; }
.dpm-failure button { background: transparent; border: 1px solid currentColor; color: inherit; border-radius: 8px; padding: 2px 10px; cursor: pointer; }
.dpm-note { margin: 0; font-size: 11px; color: var(--dsw-alias-label-tertiary); line-height: 1.6; }
.dpm-note code { font-size: 11px; overflow-wrap: anywhere; }
`

/** Inject the stylesheet once per page (idempotent). */
export function ensureStyle(): void {
  if (typeof document === 'undefined') return
  if (document.querySelector('style[data-plugin-css="dsh-plugin-manager"]') !== null) return
  const tag = document.createElement('style')
  tag.dataset.plugin = 'dsh-plugin-manager'
  tag.dataset.pluginCss = 'dsh-plugin-manager'
  tag.textContent = CSS
  document.head.appendChild(tag)
}
