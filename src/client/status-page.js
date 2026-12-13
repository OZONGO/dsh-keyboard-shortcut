/**
 * @module dsh-keyboard-shortcut/status-page
 *
 * Opens the DeepSeek status page in the right sidebar's browser.
 *
 * ## What "reuse" means here
 *
 * A press must show *the status page*. It must not reveal whatever page the
 * browser tab happens to be showing: an earlier revision focused any open
 * browser tab, so a user with a documentation page in the sidebar pressed the
 * key and got that page back instead of the status page.
 *
 * The rule is therefore about the page, not the tab: a browser tab is reused
 * only while it is showing the status host, and anything else gets a new tab.
 * Reusing by tab identity would still be wrong — the user may have navigated
 * that tab somewhere else since — and hijacking an existing tab by pointing it
 * at the status page would throw away whatever the user was reading.
 *
 * ## Where a tab's address is read from
 *
 * The controller keeps an inventory of open tabs — `{sessionId, tabId, kind,
 * contentId}` — and a page's `contentId` is `sidebar://browser/<uuid>`, which
 * says nothing about the address inside it. The address lives in the browser
 * tab type's own persisted store (`dsh.sidebar-browser.v1.<sessionId>`, written
 * on every navigation), so that is what this module reads. It is a private
 * shape rather than a contract: when it is missing or shaped differently the
 * reader reports "unknown" and the caller falls back to the tab this plugin
 * opened last, which is the only address it can vouch for.
 *
 * The inventory itself is a member of the controller class rather than of the
 * published `ISidebarRight` face, so both it and the browser store are read
 * defensively: an absent member degrades the shortcut to "open a new tab".
 *
 * ## Why the plugin performs the open itself
 *
 * `ctx.sidebarRight.openTab('browser', …)` always mints a new tab: the browser
 * tab type is registered `multiple: true`, and the controller derives a
 * multiple type's content address as `sidebar://browser/<uuid>`, so two calls
 * can never land on one tab. The deduplicating path is the layout store's own
 * `openContent` action, which focuses an existing page when the content address
 * is exactly `sidebar://browser` — but that path carries no `params`, so it
 * cannot also hand the page a URL, and the public face offers no way to address
 * it. `openResource` is not an alternative either: it accepts only
 * `dsh-resource://` addresses and throws for a page address.
 *
 * ## What the controller will and will not do
 *
 * `focus(tabId)` is a no-op for a tab outside the on-screen session's layout, so
 * the reuse path is gated on the published `mounted` observable — the session
 * whose tabs the sidebar is showing — rather than on a `try`/`catch`. The column
 * expands itself on any open, so only the reuse path needs an explicit
 * expansion.
 *
 * If DSH later exposes "reveal this address, reusing the tab that already holds
 * it", this module should call that instead and both readers below should be
 * deleted.
 */

/** The page this shortcut exists for. */
export const STATUS_URL = 'https://status.deepseek.com/'

/** The host whose pages count as "the status page". */
export const STATUS_HOST = 'status.deepseek.com'

/** The sidebar tab kind that renders a web page. */
const BROWSER_KIND = 'browser'

/**
 * Prefix of the browser tab type's persisted store.
 *
 * `defineStore` composes a session-scoped key as `<persist>.<sessionId>`, and
 * the browser type declares `persist: 'dsh.sidebar-browser.v1'`.
 */
const BROWSER_STORE_PREFIX = 'dsh.sidebar-browser.v1.'

/**
 * The tab each session was last sent to the status page in.
 *
 * Only consulted when the persisted store cannot answer — a fresh tab has no
 * entry until its first navigation lands, and a window without Web storage has
 * none at all. It is never used to override an address the store *does* report,
 * because a tab the user navigated away from is not the status page any more.
 *
 * @type {Map<string, string>}
 */
const lastOpened = new Map()

/**
 * Read Web storage without throwing in a locked-down context.
 *
 * @returns A `Storage`, or `undefined`.
 */
function safeStorage() {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

/**
 * Test whether an address is a page on the status host.
 *
 * The whole host counts, not one path: the site redirects to a locale prefix
 * and serves several views, and all of them are "the status page" as far as this
 * shortcut is concerned. A malformed address is not.
 *
 * @param url - An absolute URL, or `undefined`.
 * @returns Whether it points at the status host.
 */
export function isStatusAddress(url) {
  if (typeof url !== 'string' || url === '') return false
  try {
    const parsed = new URL(url)
    return parsed.hostname.toLowerCase() === STATUS_HOST
  } catch {
    return false
  }
}

/**
 * Read the address a browser tab is currently showing.
 *
 * @param storage - Web storage, or `undefined`.
 * @param sessionId - Session owning the tab.
 * @param tabId - Tab to read.
 * @returns The address, or `undefined` when the store cannot answer.
 */
export function browserTabAddress(storage, sessionId, tabId) {
  if (storage === undefined || typeof sessionId !== 'string') return undefined
  let raw
  try {
    raw = storage.getItem(`${BROWSER_STORE_PREFIX}${sessionId}`)
  } catch {
    return undefined
  }
  if (raw === null || raw === undefined) return undefined
  let state
  try {
    state = JSON.parse(raw)
  } catch {
    return undefined
  }
  const saved = state?.byTab?.[tabId]
  if (saved === undefined || saved === null) return undefined
  // A saved navigation is a history plus a cursor; the selected entry is the
  // address on screen. Anything else is a checkpoint this reader cannot trust.
  const index = saved.index
  if (typeof index !== 'number' || index < 0) return undefined
  const entry = Array.isArray(saved.entries) ? saved.entries[index] : undefined
  return typeof entry?.url === 'string' ? entry.url : undefined
}

/**
 * Open the status page, or reveal the tab that already shows it.
 *
 * @param sidebar - The `sidebarRight` face, or `undefined` when the plugin that
 * provides it is not mounted.
 * @param options - Storage override, for tests.
 * @returns `'focused'` when an existing tab showing the status page was
 * revealed, `'opened'` when a new one was requested, `'no-sidebar'` without the
 * service, or `'no-session'` without a session surface to open into.
 */
export function openStatusPage(sidebar, options = {}) {
  if (sidebar === undefined) return 'no-sidebar'

  const mounted = sidebar.mounted?.getSnapshot?.()
  if (typeof mounted !== 'string' || mounted === '') return 'no-session'
  const sessionId = mounted

  const storage = 'storage' in options ? options.storage : safeStorage()
  const tabs = sidebar.openTabs?.getSnapshot?.() ?? []
  const mine = tabs.filter((tab) => tab.kind === BROWSER_KIND && tab.sessionId === sessionId)

  const addressOf = (tabId) => browserTabAddress(storage, sessionId, tabId)
  // A tab with no recorded address is either brand new — ours, opened a moment
  // ago and not yet navigated — or unreadable. Only the tab this plugin opened
  // counts in that state; any other tab is left alone, because revealing it
  // would show a page the user did not ask for.
  const remembered = lastOpened.get(sessionId)
  const showing =
    mine.find((tab) => isStatusAddress(addressOf(tab.tabId))) ??
    mine.find((tab) => addressOf(tab.tabId) === undefined && tab.tabId === remembered)

  if (showing !== undefined) {
    // Content the user cannot see is not opened, and a collapsed column would
    // hide the tab this shortcut is meant to reveal.
    if (sidebar.isExpanded?.() !== true) sidebar.toggleExpanded?.()
    sidebar.focus?.(showing.tabId)
    lastOpened.set(sessionId, showing.tabId)
    return 'focused'
  }

  const before = new Set(mine.map((tab) => tab.tabId))
  sidebar.openTab(BROWSER_KIND, { params: { url: STATUS_URL } })
  // The controller mints the id, so the tab that appeared is the one to
  // remember. A store that has not published yet simply leaves the map alone.
  const opened = (sidebar.openTabs?.getSnapshot?.() ?? []).filter(
    (tab) => tab.kind === BROWSER_KIND && tab.sessionId === sessionId && !before.has(tab.tabId)
  )
  if (opened.length > 0) lastOpened.set(sessionId, opened[opened.length - 1].tabId)
  return 'opened'
}

/**
 * Forget which tab each session was sent to.
 *
 * Exported for tests: the map is process-wide, so one case's memory would
 * otherwise leak into the next.
 *
 * @returns Nothing.
 */
export function resetStatusPageMemory() {
  lastOpened.clear()
}

export { BROWSER_KIND, BROWSER_STORE_PREFIX }
