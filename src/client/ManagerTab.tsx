/**
 * The 管理 tab: the plugin & integration inventory rendered in the Plugins
 * settings section. One card per profile bundle and per manual patch insert,
 * each with a live status dot and an enable/disable switch whose toggle
 * rides the plugin's fenced API; the switch holds its optimistic target
 * state (card border highlighted) until the live Loader state converges
 * through the config hot-reload.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, ManagerApiError } from './api.ts'
import type { ManagerKey } from './locales.ts'
import { zh } from './locales.ts'
import type { LiveEntryState, ManagerItem, ManagerSnapshot } from '../model.ts'

/** Component props: the locale seat provided by the settings slot renderer. */
export interface ManagerTabProps {
  t: (key: ManagerKey) => string
}

type ViewState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | { readonly status: 'ready'; readonly snapshot: ManagerSnapshot }

/** Effective visual state of one item's entries. */
interface DotState { phase: LiveEntryState['phase'] | undefined; off: boolean }

/** Live dot state across an item's entries (all-disabled → off; any failure → failed). */
function dotOf(item: ManagerItem, live: Record<string, LiveEntryState>): DotState {
  const states = item.entryIds.map(id => live[id]).filter((state): state is LiveEntryState => state !== undefined)
  if (states.length === 0) return { phase: undefined, off: false }
  if (states.every(state => state.disabled)) return { phase: undefined, off: true }
  if (states.some(state => state.phase === 'failed')) return { phase: 'failed', off: false }
  if (states.every(state => state.phase === 'active')) return { phase: 'active', off: false }
  const first = states.find(state => state.phase !== 'unobserved')
  return { phase: first?.phase ?? 'unobserved', off: false }
}

/** Whether an item's entries are all enabled in the live snapshot. */
function liveEnabled(item: ManagerItem, live: Record<string, LiveEntryState>): boolean {
  const states = item.entryIds.map(id => live[id]).filter((state): state is LiveEntryState => state !== undefined)
  if (states.length === 0) return true
  return !states.every(state => state.disabled)
}

/** Phase → localized label. */
function phaseLabel(phase: LiveEntryState['phase'] | undefined, t: ManagerTabProps['t']): string {
  if (phase === undefined) return ''
  const keys: Record<LiveEntryState['phase'], ManagerKey> = {
    active: 'phaseActive',
    loading: 'phaseLoading',
    pending: 'phasePending',
    failed: 'phaseFailed',
    unloading: 'phaseUnloading',
    unobserved: 'phaseUnobserved',
  }
  return t(keys[phase])
}

/** Reload delays after a toggle, giving the config hot-reload time to settle. */
const REFRESH_DELAYS_MS = [400, 1500, 3500]

/** Safety horizon after which an unconverged optimistic state stops pulsing. */
const PENDING_HORIZON_MS = 10_000

/** Render the manager tab.
 * @param props - the locale seat (`t`), provided by the settings slot renderer.
 * @returns the tab element tree.
 */
export function ManagerTab({ t }: ManagerTabProps): ReactNode {
  const [view, setView] = useState<ViewState>({ status: 'loading' })
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set())
  const [pending, setPending] = useState<Record<string, boolean>>({})
  const [message, setMessage] = useState<string | null>(null)
  const timers = useRef<number[]>([])
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      for (const timer of timers.current) window.clearTimeout(timer)
      timers.current = []
    }
  }, [])

  const load = (): void => {
    void api.list().then(
      (snapshot) => {
        if (!mounted.current) return
        setView({ status: 'ready', snapshot })
        // Drop optimistic states the live snapshot has converged to.
        setPending(previous => {
          let changed = false
          const next: Record<string, boolean> = {}
          for (const [key, targetDisabled] of Object.entries(previous)) {
            const item = snapshot.items.find(candidate => candidate.key === key)
            const settled = item !== undefined && item.entryIds.length > 0
              ? item.entryIds.every(id => snapshot.live[id]?.disabled === true) === targetDisabled
              : true
            if (settled) changed = true
            else next[key] = targetDisabled
          }
          return changed ? next : previous
        })
      },
      (error: unknown) => {
        if (!mounted.current) return
        setView({ status: 'error', message: error instanceof Error ? error.message : String(error) })
      },
    )
  }

  useEffect(() => { load() }, [])

  const scheduleRefresh = (): void => {
    for (const delay of REFRESH_DELAYS_MS) {
      timers.current.push(window.setTimeout(load, delay))
    }
  }

  const toggle = (item: ManagerItem): void => {
    if (busy.has(item.key)) return
    const snapshot = view.status === 'ready' ? view.snapshot : undefined
    const currentlyEnabled = pending[item.key] !== undefined
      ? !pending[item.key]
      : (snapshot !== undefined ? liveEnabled(item, snapshot.live) : true)
    const targetDisabled = currentlyEnabled
    setMessage(null)
    setBusy(previous => new Set(previous).add(item.key))
    setPending(previous => ({ ...previous, [item.key]: targetDisabled }))
    // Stop pulsing at the horizon even if the live state never reports back.
    timers.current.push(window.setTimeout(() => {
      setPending(previous => {
        if (!(item.key in previous)) return previous
        const next = { ...previous }
        delete next[item.key]
        return next
      })
    }, PENDING_HORIZON_MS))
    void api.toggle(item.key, targetDisabled).then(
      () => {
        if (!mounted.current) return
        scheduleRefresh()
      },
      (error: unknown) => {
        if (!mounted.current) return
        setPending(previous => {
          if (!(item.key in previous)) return previous
          const next = { ...previous }
          delete next[item.key]
          return next
        })
        const detail = error instanceof ManagerApiError
          ? `${error.code}: ${error.message}`
          : error instanceof Error ? error.message : String(error)
        setMessage(`${t('saveFailed')} — ${detail}`)
      },
    ).finally(() => {
      if (!mounted.current) return
      setBusy(previous => {
        const next = new Set(previous)
        next.delete(item.key)
        return next
      })
    })
  }

  const snapshot = view.status === 'ready' ? view.snapshot : undefined
  const filtered = useMemo(() => {
    if (snapshot === undefined) return []
    const needle = query.trim().toLocaleLowerCase()
    if (needle === '') return snapshot.items
    return snapshot.items.filter(item => [item.key, item.title, item.description, item.source]
      .some(value => value.toLocaleLowerCase().includes(needle)))
  }, [query, snapshot])
  const bundles = filtered.filter(item => item.kind === 'bundle')
  const entries = filtered.filter(item => item.kind === 'entry')

  const renderCard = (item: ManagerItem): ReactNode => {
    const live = snapshot?.live ?? {}
    const dot = snapshot !== undefined ? dotOf(item, live) : { phase: undefined, off: false }
    const enabled = pending[item.key] !== undefined
      ? !pending[item.key]
      : (snapshot !== undefined ? liveEnabled(item, live) : true)
    const isPending = pending[item.key] !== undefined
    const isBusy = busy.has(item.key)
    const stateLabel = isPending ? t('pending') : enabled ? t('enabled') : t('disabled')
    const phaseText = phaseLabel(dot.phase, t)
    return (
      <li
        key={`${item.kind}:${item.key}`}
        className="dpm-card"
        data-off={enabled ? undefined : 'true'}
        data-pending={isPending ? 'true' : undefined}
      >
        <div className="dpm-main">
          <div className="dpm-title-row">
            <span
              className="dpm-dot"
              data-phase={dot.off ? undefined : dot.phase}
              data-off={dot.off ? 'true' : undefined}
              role="img"
              aria-label={dot.off ? t('disabled') : phaseText || t('enabled')}
              title={dot.off ? t('disabled') : phaseText || t('enabled')}
            />
            <strong className="dpm-name" title={item.key}>{item.title}</strong>
            {item.version !== '' ? <span className="dpm-ver">{item.version}</span> : null}
            {item.hasClient ? <span className="dpm-tag" data-kind="ui">{t('badgeUi')}</span> : null}
            {item.mcp ? <span className="dpm-tag" data-kind="mcp">{t('badgeMcp')}</span> : null}
            {item.system ? <span className="dpm-tag" data-kind="sys">{t('badgeSystem')}</span> : null}
          </div>
          {item.description !== '' ? <p className="dpm-desc">{item.description}</p> : null}
          <div className="dpm-sub">
            {item.source !== '' ? <code title={item.key}>{item.source}</code> : null}
            {item.kind === 'bundle' && item.entryIds.length > 1
              ? <span>{item.entryIds.length} {t('entryRows')}</span>
              : null}
            {item.kind === 'bundle' && !item.system && item.entryIds.length > 0
              ? <span className="dpm-status">{stateLabel}</span>
              : null}
            {item.kind === 'entry' ? <span className="dpm-status">{stateLabel}</span> : null}
          </div>
        </div>
        {item.system || item.entryIds.length === 0 ? null : (
          <div className="dpm-side">
            <button
              type="button"
              role="switch"
              className="dpm-switch"
              aria-checked={enabled}
              aria-label={`${item.title} — ${enabled ? t('switchOn') : t('switchOff')}`}
              disabled={isBusy}
              onClick={() => { toggle(item) }}
            >
              <span className="dpm-knob" />
            </button>
          </div>
        )}
      </li>
    )
  }

  return (
    <div className="dpm-root">
      <h3 className="dpm-title">{t('heading')}</h3>
      <p className="dpm-intro">{t('intro')}</p>
      {snapshot !== undefined ? (
        <div className="dpm-meta">
          <span className="dpm-chip">{t('profile')}: {snapshot.profile.name}</span>
          <code className="dpm-path">{snapshot.profile.dir}</code>
        </div>
      ) : null}
      <label className="dpm-search">
        <span aria-hidden="true">⌕</span>
        <span className="dpm-path" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{t('search')}</span>
        <input
          type="search"
          value={query}
          placeholder={t('search')}
          aria-label={t('search')}
          onChange={(event) => { setQuery(event.currentTarget.value) }}
        />
      </label>
      {message !== null ? (
        <div className="dpm-failure" role="alert">
          <span>{message}</span>
        </div>
      ) : null}
      {view.status === 'loading' ? <p className="dpm-status">{t('loading')}</p> : null}
      {view.status === 'error' ? (
        <div className="dpm-failure" role="alert">
          <span>{t('error')} — {view.message}</span>
          <button type="button" onClick={() => { setView({ status: 'loading' }); load() }}>{t('retry')}</button>
        </div>
      ) : null}
      {view.status === 'ready' ? (
        <>
          {snapshot!.items.length === 0 ? <p className="dpm-status">{t('empty')}</p> : null}
          {snapshot!.items.length > 0 && filtered.length === 0 ? <p className="dpm-status">{t('emptySearch')}</p> : null}
          {bundles.length > 0 ? (
            <section>
              <div className="dpm-sec-head">
                <h4>{t('sectionBundles')}</h4>
                <span className="dpm-badge">{bundles.length}</span>
              </div>
              <ul className="dpm-cards">{bundles.map(renderCard)}</ul>
            </section>
          ) : null}
          {entries.length > 0 ? (
            <section>
              <div className="dpm-sec-head">
                <h4>{t('sectionEntries')}</h4>
                <span className="dpm-badge">{entries.length}</span>
              </div>
              <ul className="dpm-cards">{entries.map(renderCard)}</ul>
            </section>
          ) : null}
        </>
      ) : null}
      <p className="dpm-note">{t('liveNote')}</p>
      <p className="dpm-note">{t('cliNote')}</p>
    </div>
  )
}

/** zh dictionary re-export so the tab renders sane copy before the locale seat binds. */
export { zh as fallbackDictionary }
