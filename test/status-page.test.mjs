/**
 * Unit tests for the status-page shortcut.
 *
 * Two rules are pinned here, and they are the whole point of the shortcut:
 *
 * 1. a press must show **the status page**, so a browser tab is reused only
 *    while it is showing the status host; and
 * 2. a press must not pile up duplicate tabs, so a second press reveals the tab
 *    the first one opened instead of minting another.
 *
 * The earlier revision reused any open browser tab, which is the reported bug:
 * with a documentation page in the sidebar, the key brought that page back
 * instead of opening the status page.
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'

import {
  openStatusPage,
  resetStatusPageMemory,
  isStatusAddress,
  browserTabAddress,
  STATUS_URL,
  STATUS_HOST,
  BROWSER_KIND,
  BROWSER_STORE_PREFIX
} from '../src/client/status-page.js'

/**
 * Build a Web-storage double holding browser-tab snapshots.
 *
 * @param state - Map from session id to the persisted `{byTab}` document.
 * @returns A `Storage`-shaped object.
 */
function storageFor(state = {}) {
  const entries = new Map(
    Object.entries(state).map(([sessionId, byTab]) => [
      `${BROWSER_STORE_PREFIX}${sessionId}`,
      JSON.stringify({ byTab })
    ])
  )
  return {
    getItem: (key) => (entries.has(key) ? entries.get(key) : null),
    setItem: (key, value) => {
      entries.set(key, value)
    },
    removeItem: (key) => {
      entries.delete(key)
    }
  }
}

/**
 * Build a saved browser-tab state showing one address.
 *
 * @param url - The address on screen.
 * @returns The persisted tab state.
 */
function showing(url) {
  return { entries: [{ url, title: new URL(url).hostname }], index: 0 }
}

/**
 * Build a fake `sidebarRight` face.
 *
 * The fake mints a tab id on `openTab`, the way the real controller does, and
 * adds it to the inventory, so the "remember what we opened" path is exercised
 * rather than assumed.
 *
 * @param options - On-screen session, open tabs, expansion state, and storage.
 * @returns The face plus the calls it recorded.
 */
function sidebarFor(options = {}) {
  const calls = { opened: [], focused: [], toggled: 0 }
  // `sessionId: undefined` means "no on-screen surface", so the default has to be
  // keyed on presence rather than on the value.
  const sessionId = 'sessionId' in options ? options.sessionId : 's1'
  const tabs = [...(options.tabs ?? [])]
  let minted = 0
  return {
    calls,
    tabs,
    // The published member: the session whose tabs the sidebar is showing.
    mounted: { getSnapshot: () => sessionId, subscribe: () => () => {} },
    isExpanded: () => options.expanded ?? false,
    toggleExpanded: () => {
      calls.toggled += 1
    },
    focus: (tabId) => {
      calls.focused.push(tabId)
    },
    openTab: (kind, opts) => {
      calls.opened.push({ kind, opts })
      minted += 1
      const tabId = `minted-${minted}`
      tabs.push({ sessionId, tabId, kind, contentId: `sidebar://browser/${tabId}` })
    },
    openTabs: { getSnapshot: () => tabs }
  }
}

describe('isStatusAddress', () => {
  it('accepts the status host, whatever the path', () => {
    // The site redirects to a locale prefix and serves several views; all of
    // them are the page this shortcut exists for.
    assert.equal(isStatusAddress('https://status.deepseek.com/'), true)
    assert.equal(isStatusAddress('https://status.deepseek.com/zh-CN/'), true)
    assert.equal(isStatusAddress('https://STATUS.deepseek.com/incidents/7'), true)
  })

  it('rejects another host, a lookalike host, and junk', () => {
    assert.equal(isStatusAddress('https://platform.deepseek.com/'), false)
    assert.equal(isStatusAddress('https://status.deepseek.com.evil.test/'), false)
    assert.equal(isStatusAddress('https://status.deepseek.co/'), false)
    assert.equal(isStatusAddress(undefined), false)
    assert.equal(isStatusAddress('not a url'), false)
  })
})

describe('browserTabAddress', () => {
  it('reads the selected entry of a saved navigation', () => {
    const storage = storageFor({ s1: { 'tab-1': { entries: [{ url: 'https://a.test/' }, { url: STATUS_URL }], index: 1 } } })
    assert.equal(browserTabAddress(storage, 's1', 'tab-1'), STATUS_URL)
  })

  it('reports nothing for a tab the store does not know', () => {
    assert.equal(browserTabAddress(storageFor({}), 's1', 'tab-1'), undefined)
    assert.equal(browserTabAddress(storageFor({ s1: {} }), 's1', 'tab-1'), undefined)
  })

  it('reports nothing for a saved state with no selected entry', () => {
    // A fresh tab persists `index: -1` until its first navigation lands. That is
    // "unknown", not "the status page".
    const storage = storageFor({ s1: { 'tab-1': { entries: [], index: -1 } } })
    assert.equal(browserTabAddress(storage, 's1', 'tab-1'), undefined)
  })

  it('survives storage that throws, is absent, or holds junk', () => {
    const throwing = {
      getItem: () => {
        throw new Error('denied')
      }
    }
    assert.equal(browserTabAddress(throwing, 's1', 'tab-1'), undefined)
    assert.equal(browserTabAddress(undefined, 's1', 'tab-1'), undefined)
    const junk = { getItem: () => '{not json' }
    assert.equal(browserTabAddress(junk, 's1', 'tab-1'), undefined)
  })
})

describe('openStatusPage', () => {
  beforeEach(() => {
    resetStatusPageMemory()
  })

  it('reports no-sidebar without the service', () => {
    assert.equal(openStatusPage(undefined), 'no-sidebar')
  })

  it('reports no-session without an on-screen surface', () => {
    const sidebar = sidebarFor({ sessionId: undefined })
    assert.equal(openStatusPage(sidebar, { storage: storageFor() }), 'no-session')
    assert.deepEqual(sidebar.calls.opened, [])
  })

  it('reports no-session when the sidebar face omits the mounted observable', () => {
    // `mounted` is the published member; a composition that provides a different
    // shape must degrade to "unavailable" rather than throw into the dispatcher.
    const sidebar = { openTab: () => assert.fail('must not open a tab without a session') }
    assert.equal(openStatusPage(sidebar, { storage: storageFor() }), 'no-session')
  })

  it('opens a browser tab at the status page when none is open', () => {
    const sidebar = sidebarFor({ tabs: [] })
    assert.equal(openStatusPage(sidebar, { storage: storageFor() }), 'opened')
    assert.deepEqual(sidebar.calls.opened, [{ kind: BROWSER_KIND, opts: { params: { url: STATUS_URL } } }])
    assert.deepEqual(sidebar.calls.focused, [])
  })

  it('does NOT reveal an open browser tab showing another page', () => {
    // The reported bug: with a documentation page in the sidebar, the key
    // brought that page back instead of opening the status page.
    const sidebar = sidebarFor({
      tabs: [{ sessionId: 's1', tabId: 'tab-7', kind: BROWSER_KIND, contentId: 'sidebar://browser/abc' }],
      expanded: true
    })
    const storage = storageFor({ s1: { 'tab-7': showing('https://docs.example.test/guide') } })
    assert.equal(openStatusPage(sidebar, { storage }), 'opened')
    assert.deepEqual(sidebar.calls.focused, [], 'the other page must not be revealed')
    assert.deepEqual(sidebar.calls.opened, [{ kind: BROWSER_KIND, opts: { params: { url: STATUS_URL } } }])
  })

  it('reveals a browser tab that is showing the status page', () => {
    const sidebar = sidebarFor({
      tabs: [{ sessionId: 's1', tabId: 'tab-7', kind: BROWSER_KIND, contentId: 'sidebar://browser/abc' }],
      expanded: true
    })
    const storage = storageFor({ s1: { 'tab-7': showing(STATUS_URL) } })
    assert.equal(openStatusPage(sidebar, { storage }), 'focused')
    assert.deepEqual(sidebar.calls.focused, ['tab-7'])
    assert.deepEqual(sidebar.calls.opened, [], 'a second press must not mint another tab')
    assert.equal(sidebar.calls.toggled, 0, 'an expanded column must be left alone')
  })

  it('expands a collapsed column before revealing the tab', () => {
    // `focus` is a no-op for a tab the user cannot see, so the column has to be
    // open before the reveal is worth anything.
    const sidebar = sidebarFor({
      tabs: [{ sessionId: 's1', tabId: 'tab-7', kind: BROWSER_KIND, contentId: 'sidebar://browser/abc' }],
      expanded: false
    })
    const storage = storageFor({ s1: { 'tab-7': showing(STATUS_URL) } })
    assert.equal(openStatusPage(sidebar, { storage }), 'focused')
    assert.equal(sidebar.calls.toggled, 1)
    assert.deepEqual(sidebar.calls.focused, ['tab-7'])
  })

  it('reuses the tab it just opened, even before the store records its address', () => {
    // The tab is minted synchronously but the browser store only learns its
    // address once navigation lands. Pressing twice in a row must not produce
    // two tabs.
    const sidebar = sidebarFor({ tabs: [], expanded: true })
    const storage = storageFor()
    assert.equal(openStatusPage(sidebar, { storage }), 'opened')
    assert.equal(openStatusPage(sidebar, { storage }), 'focused')
    assert.equal(sidebar.calls.opened.length, 1, 'the second press must reuse the first tab')
    assert.deepEqual(sidebar.calls.focused, ['minted-1'])
  })

  it('opens a new tab once the tab it opened was navigated elsewhere', () => {
    // Remembering the tab id is a hint about a tab that has no recorded address
    // yet — not a claim that the tab still shows the status page.
    const sidebar = sidebarFor({ tabs: [], expanded: true })
    const storage = storageFor()
    assert.equal(openStatusPage(sidebar, { storage }), 'opened')
    // The page loads and the store records where it went.
    storage.setItem(
      `${BROWSER_STORE_PREFIX}s1`,
      JSON.stringify({ byTab: { 'minted-1': showing('https://example.test/') } })
    )
    assert.equal(openStatusPage(sidebar, { storage }), 'opened')
    assert.equal(sidebar.calls.opened.length, 2)
  })

  it('ignores a browser tab that belongs to another session', () => {
    // `focus` is a no-op outside the on-screen layout, so counting another
    // session's tab as "already open" would make the shortcut do nothing.
    const sidebar = sidebarFor({
      tabs: [{ sessionId: 'other', tabId: 'tab-9', kind: BROWSER_KIND, contentId: 'sidebar://browser/xyz' }]
    })
    const storage = storageFor({ other: { 'tab-9': showing(STATUS_URL) } })
    assert.equal(openStatusPage(sidebar, { storage }), 'opened')
    assert.deepEqual(sidebar.calls.opened, [{ kind: BROWSER_KIND, opts: { params: { url: STATUS_URL } } }])
  })

  it('ignores a non-browser tab in the same session', () => {
    const sidebar = sidebarFor({
      tabs: [{ sessionId: 's1', tabId: 'tab-1', kind: 'guide', contentId: 'sidebar://guide' }]
    })
    assert.equal(openStatusPage(sidebar, { storage: storageFor() }), 'opened')
  })

  it('leaves an unknown-address tab alone unless the plugin opened it', () => {
    // With no readable address the plugin cannot vouch for the tab, and
    // revealing it would show a page the user did not ask for.
    const sidebar = sidebarFor({
      tabs: [{ sessionId: 's1', tabId: 'tab-7', kind: BROWSER_KIND, contentId: 'sidebar://browser/abc' }],
      expanded: true
    })
    assert.equal(openStatusPage(sidebar, { storage: undefined }), 'opened')
    assert.deepEqual(sidebar.calls.focused, [])
  })

  it('exposes the host it treats as the status page', () => {
    assert.equal(STATUS_HOST, 'status.deepseek.com')
    assert.equal(new URL(STATUS_URL).hostname, STATUS_HOST)
  })
})
