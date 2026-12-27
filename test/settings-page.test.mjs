/**
 * Render tests for the settings page.
 *
 * The page is the plugin's visible surface, so this exercises it the way the
 * settings shell does — through the component the registration hands to
 * `settings.section` — and asserts that it renders the four sections, that a row
 * shows its binding, that the read-only table is actually read-only, and that
 * the preference switch calls back.
 *
 * ## Why the service is shaped like the plugin's own
 *
 * The page does not read the catalog itself: it needs the two page keys, which
 * have no catalog row at all, the refusal classification of a save, and the list
 * of commands this plugin may edit. The service publishes those (`ownedRows`,
 * `foreignRows`, `fixedKeys`, `saveBinding`) and the page renders them as given.
 * These tests therefore build the service the same way `index.js` does.
 *
 * Rendering goes through `react-dom/server`, which needs no DOM. That is also
 * why every `useSyncExternalStore` call passes a `getServerSnapshot`: without it
 * the page throws during the shell's first paint.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  createSettingsPage,
  describeFailure,
  injectStyles,
  makeRecorder,
  matchesQuery,
  STYLESHEET
} from '../src/client/settings-page.js'

/** The class prefix the page uses for its rows. */
const ROW = 'dshKbd_row'

/**
 * A row for a command this plugin owns, delivered by the registry.
 *
 * @param overrides - Fields to replace.
 * @returns The row.
 */
function ownedRow(overrides = {}) {
  return {
    id: 'keyboard-shortcut.effort-up',
    label: () => 'Increase reasoning effort',
    binding: { code: 'Digit2', modifiers: ['control'] },
    keys: ['Control', '+', '2'],
    modified: false,
    issue: null,
    conflicts: [],
    ...overrides
  }
}

/** A row owned by another plugin. */
const FOREIGN_ROW = {
  id: 'session.new',
  label: () => 'New session',
  binding: { code: 'KeyN', modifiers: ['primary'] },
  keys: ['Control', '+', 'N'],
  modified: false,
  issue: null,
  conflicts: []
}

/**
 * Build the service object the page renders from.
 *
 * @param options - Owned rows, foreign rows, preferences, fixed keys, and the
 * save result.
 * @returns The service face plus the writes it recorded.
 */
function serviceFor(options = {}) {
  const prefs = { optimizeComposerKeys: false, takeOverShortcutKey: true, ...options.prefs }
  const fixed =
    options.fixed ??
    [
      { id: 'nav.keyboard-shortcut.previous', label: 'Go to the previous input', keys: ['PgUp'], hint: 'Read directly.' },
      { id: 'nav.keyboard-shortcut.next', label: 'Go to the next input', keys: ['PgDn'], hint: 'Read directly.' }
    ]
  const fixedCatalog = options.fixedCatalog ?? []
  const writes = []
  const saved = options.saved ?? { status: 'saved' }
  const service = {
    writes,
    platform: options.platform ?? 'windows',
    runtime: options.runtime ?? 'desktop',
    ownedCommandIds: new Set((options.owned ?? [ownedRow()]).map((row) => row.id)),
    ownedRows: () => options.owned ?? [ownedRow()],
    foreignRows: () => [
      ...(options.foreign ?? []),
      ...fixedCatalog.map((row) => ({
        id: row.id,
        label: row.label,
        keys: Array.isArray(row.keys) ? row.keys : []
      }))
    ],
    getCatalog: () => options.catalog ?? [],
    subscribeCatalog: () => () => {},
    getFixedCatalog: () => fixedCatalog,
    subscribeFixedCatalog: () => () => {},
    getPrefs: () => prefs,
    subscribePrefs: () => () => {},
    setPref: (key, value) => {
      writes.push([key, value])
      prefs[key] = value
    },
    describeBinding: options.describeBinding ?? (() => ({ keys: [], conflicts: [] })),
    fixedKeys: () => fixed,
    saveBinding: async (id, binding) => {
      writes.push([id, binding])
      return saved
    },
    setRecording: async () => {}
  }
  return service
}

/**
 * Render the page with a locale reader that echoes keys and interpolation.
 *
 * Echoing the parameters matters: several assertions check that a value the page
 * computed — a conflicting command id, a command label — actually reaches the
 * copy, and a stub that dropped parameters would pass those assertions while the
 * real page rendered a placeholder.
 *
 * @param service - A {@link serviceFor} result.
 * @returns The rendered markup.
 */
function render(service) {
  const Page = createSettingsPage(service)
  const t = (key, params) => (params === undefined ? `t:${key}` : `t:${key}(${JSON.stringify(params)})`)
  return renderToStaticMarkup(h(Page, { t }))
}

/**
 * Count occurrences of a substring.
 *
 * @param haystack - Text to search.
 * @param needle - Substring to count.
 * @returns The count.
 */
function count(haystack, needle) {
  return haystack.split(needle).length - 1
}

describe('settings page rendering', () => {
  it('renders the page description and all four sections', () => {
    const markup = render(serviceFor({ foreign: [FOREIGN_ROW] }))
    assert.match(markup, /t:page\.description/u)
    for (const key of [
      'section.plugin.title',
      'section.fixed.title',
      'section.input.title',
      'section.core.title'
    ]) {
      assert.ok(markup.includes(`t:${key}`), `missing ${key}`)
    }
  })

  it('shows an owned command with its keycaps and an edit control', () => {
    const markup = render(serviceFor())
    assert.match(markup, /Increase reasoning effort/u)
    assert.match(markup, /Control/u)
    assert.match(markup, /2/u)
    assert.match(markup, /t:row\.change/u, 'an owned row must offer an edit control')
  })

  it('lists a foreign command without an edit control', () => {
    const markup = render(serviceFor({ owned: [], foreign: [FOREIGN_ROW] }))
    assert.match(markup, /New session/u)
    assert.match(markup, /Control/u)
    assert.doesNotMatch(markup, /t:row\.change/u, 'a foreign row must be read-only')
  })

  it('renders the Windows key-label list without doubling its separators', () => {
    // `presentBinding` already interleaves ASCII plus tokens on Windows
    // (['Ctrl', '+', 'Q']). The page used to prepend one of its own to every
    // label after the first, which produced 'Ctrl + + + Q' — the reported bug.
    const markup = render(serviceFor({ owned: [ownedRow({ keys: ['Ctrl', '+', 'Q'] })] }))
    assert.equal(count(markup, '+'), 1, 'a Windows binding must show exactly one separator')
    assert.equal(count(markup, 'dshKbd_separator'), 1, 'the plus must be styled as a separator')
  })

  it('renders a macOS label list verbatim, with no invented separator', () => {
    // macOS and Linux deliberately return the bare labels and let the CSS gap
    // space them; adding a plus here would misstate the binding.
    const markup = render(serviceFor({ owned: [ownedRow({ keys: ['⌃', 'Q'] })] }))
    assert.equal(count(markup, '+'), 0, 'a macOS binding must not gain a separator')
    assert.match(markup, /⌃/u)
  })

  it('keeps a chord adjacent, matching the service presentation', () => {
    // A two-key chord is one keystroke sequence, not a combination, so the
    // service leaves its labels adjacent on every platform.
    const markup = render(serviceFor({ owned: [ownedRow({ keys: ['Ctrl', 'K', 'C'] })] }))
    assert.equal(count(markup, '+'), 0, 'a chord must not be drawn as a combination')
  })

  it('shows a single keycap for a bare single-key binding', () => {
    const markup = render(serviceFor({ owned: [ownedRow({ keys: ['F5'] })] }))
    assert.equal(count(markup, '+'), 0, 'one key needs no separator')
    assert.match(markup, /class="dshKbd_key"/u, 'a single key still renders a keycap')
  })

  it('renders an unbound command as the "no shortcut" placeholder', () => {
    const markup = render(serviceFor({ owned: [ownedRow({ binding: null, keys: [] })] }))
    assert.match(markup, /t:row\.unbound/u)
  })

  it('marks a reserved binding rather than hiding it', () => {
    const markup = render(serviceFor({ owned: [ownedRow({ issue: 'reserved' })] }))
    assert.match(markup, /t:row\.reserved/u)
  })

  it('reports a conflict with the command that holds the combination', () => {
    const service = serviceFor({
      owned: [ownedRow({ conflicts: ['session.new'] })],
      describeBinding: () => ({ keys: [], conflicts: ['session.new'] })
    })
    const markup = render(service)
    assert.match(markup, /t:row\.conflict/u)
    assert.match(markup, /session\.new/u, 'the conflicting command must be named')
  })

  it('never reports a command as conflicting with itself', () => {
    // `describeBinding` answers for an arbitrary candidate binding, so it lists
    // the row itself: a binding trivially overlaps its own. The page must drop
    // its own id, or every row accuses itself — the reported bug.
    const service = serviceFor({
      describeBinding: () => ({ keys: [], conflicts: ['keyboard-shortcut.effort-up'] })
    })
    const markup = render(service)
    assert.doesNotMatch(markup, /t:row\.conflict/u, 'a row must not conflict with itself')
    assert.doesNotMatch(markup, /keyboard-shortcut\.effort-up/u, 'the row id must not leak as a conflict')
  })

  it('drops only its own id and keeps the other conflicting commands', () => {
    const service = serviceFor({
      describeBinding: () => ({ keys: [], conflicts: ['keyboard-shortcut.effort-up', 'session.new'] })
    })
    const markup = render(service)
    assert.match(markup, /t:row\.conflict/u, 'a real conflict must still be reported')
    assert.match(markup, /session\.new/u, 'the other command must be named')
    assert.doesNotMatch(markup, /keyboard-shortcut\.effort-up/u, 'the row id must be filtered out')
  })

  it('lists the page keys as read-only rows', () => {
    const markup = render(serviceFor({ owned: [], foreign: [FOREIGN_ROW] }))
    assert.match(markup, /t:section\.fixed\.title/u)
    assert.match(markup, /Go to the previous input/u)
    assert.match(markup, /Go to the next input/u)
    assert.match(markup, /PgUp/u)
    assert.match(markup, /PgDn/u)
    // These rows have no catalog entry, so they must not offer an edit control
    // and must not be described as unbound.
    assert.doesNotMatch(markup, /t:row\.change/u, 'a page-key row must be read-only')
  })

  it('renders an empty state when no fixed keys are published', () => {
    const markup = render(serviceFor({ owned: [], foreign: [FOREIGN_ROW], fixed: [] }))
    assert.match(markup, /t:section\.empty/u)
  })

  it('renders an empty state when no command is published', () => {
    const markup = render(serviceFor({ owned: [], foreign: [] }))
    assert.match(markup, /t:section\.empty/u)
  })

  it('renders the preference switch in its off state', () => {
    const markup = render(serviceFor({ owned: [] }))
    assert.match(markup, /t:input\.optimize\.label/u)
    assert.match(markup, /role="switch"/u)
    assert.match(markup, /aria-checked="false"/u)
  })

  it('renders the preference switch as checked when enabled', () => {
    const markup = render(serviceFor({ owned: [], prefs: { optimizeComposerKeys: true } }))
    assert.match(markup, /aria-checked="true"/u)
  })

  it('routes every owned command through the editable row', () => {
    const second = ownedRow({ id: 'keyboard-shortcut.effort-down', label: () => 'Decrease reasoning effort' })
    const markup = render(serviceFor({ owned: [ownedRow(), second], foreign: [FOREIGN_ROW] }))
    assert.match(markup, /Increase reasoning effort/u)
    assert.match(markup, /Decrease reasoning effort/u)
    assert.equal(count(markup, 't:row.change'), 2, 'both owned rows must be editable')
  })

  it('renders the page title and counts only modified rows as customised', () => {
    const untouched = render(serviceFor())
    assert.match(untouched, /t:page\.title/u)
    assert.doesNotMatch(untouched, /t:page\.modified/u)

    const markup = render(serviceFor({ owned: [ownedRow({ modified: true })] }))
    assert.match(markup, /t:page\.modified\(\{&quot;count&quot;:1\}\)/u)
  })

  it('renders the search field and matches by label, key, alias and id', () => {
    const markup = render(serviceFor())
    assert.match(markup, /role="search"/u)
    assert.match(markup, /t:search\.placeholder/u)
    assert.match(markup, /t:search\.label/u)

    const row = ownedRow({
      id: 'keyboard-shortcut.effort-up',
      label: () => 'Increase reasoning effort',
      keys: ['Ctrl', '+', '2'],
      aliases: ['thinking level']
    })
    assert.equal(matchesQuery(row, ''), true)
    assert.equal(matchesQuery(row, '   '), true)
    assert.equal(matchesQuery(row, 'EFFORT'), true)
    assert.equal(matchesQuery(row, 'ctrl 2'), true)
    assert.equal(matchesQuery(row, 'thinking'), true)
    assert.equal(matchesQuery(row, 'keyboard-shortcut.effort'), true)
    assert.equal(matchesQuery(row, 'effort nope'), false)
  })

  it('keeps the application shortcut reference behind a collapsed disclosure', () => {
    const markup = render(serviceFor({ foreign: [FOREIGN_ROW] }))
    assert.match(markup, /aria-expanded="false"/u)
    assert.match(markup, /t:section\.core\.expand\(\{&quot;count&quot;:1\}\)/u)
    assert.match(markup, /hidden=""/u, 'the reference card starts hidden')
    assert.match(markup, /New session/u, 'the hidden card is still rendered for the disclosure')
  })

  it('renders the Ctrl+/ takeover switch from the preference store', () => {
    const on = render(serviceFor({ owned: [] }))
    assert.match(on, /t:input\.takeover\.label/u)
    assert.match(on, /data-preference="takeOverShortcutKey"[^>]*aria-checked="true"/u)

    const off = render(serviceFor({ owned: [], prefs: { takeOverShortcutKey: false } }))
    assert.match(off, /data-preference="takeOverShortcutKey"[^>]*aria-checked="false"/u)
  })

  it('shows the unbound-default note only while some row is unbound by default', () => {
    const unbound = render(serviceFor({ owned: [ownedRow({ binding: null, keys: [] })] }))
    assert.match(unbound, /t:section\.plugin\.unboundNote\(\{&quot;count&quot;:1\}\)/u)
    assert.doesNotMatch(render(serviceFor()), /t:section\.plugin\.unboundNote/u)
  })

  it('names a conflicting command by its catalog label, falling back to its id', () => {
    const catalog = [{ id: 'session.new', label: 'New session', keys: ['Ctrl', 'N'], aliases: [], binding: null, modified: false, conflicts: [], issue: null }]
    const markup = render(
      serviceFor({
        owned: [ownedRow({ conflicts: ['session.new'] })],
        catalog,
        describeBinding: () => ({ keys: [], conflicts: ['session.new'] })
      })
    )
    assert.match(markup, /t:row\.conflict\(\{&quot;ids&quot;:&quot;New session&quot;\}\)/u)
    assert.doesNotMatch(markup, /&quot;ids&quot;:&quot;session\.new&quot;/u)
  })

  it('shows an unsupported-key issue on the row', () => {
    const markup = render(serviceFor({ owned: [ownedRow({ issue: 'unsupported-key' })] }))
    assert.match(markup, /t:row\.unsupportedKey/u)
  })

  it('offers Clear for a bound row and a labelled Restore for a modified row', () => {
    const bound = render(serviceFor())
    assert.match(bound, />t:row\.remove</u)
    assert.doesNotMatch(bound, /t:row\.restoreLabel/u)

    const modified = render(serviceFor({ owned: [ownedRow({ modified: true })] }))
    assert.match(modified, /t:row\.restoreLabel/u)
    assert.match(modified, />t:row\.remove</u)

    const unbound = render(serviceFor({ owned: [ownedRow({ binding: null, keys: [] })] }))
    assert.doesNotMatch(unbound, />t:row\.remove</u)
  })

  it('lists fixed actions from the fixed catalog as read-only reference rows', () => {
    const markup = render(
      serviceFor({
        owned: [],
        foreign: [],
        fixedCatalog: [
          { id: 'fixed.slash', label: 'Slash command menu', keys: ['/'], bindings: [], group: 'menus' }
        ]
      })
    )
    assert.match(markup, /Slash command menu/u)
    assert.ok(markup.includes('/'), 'the fixed key label must render')
    assert.doesNotMatch(markup, /t:row\.change/u, 'a fixed action must be read-only')
  })

  it('resolves a fixed-action conflict id to its readable fixed label', () => {
    const markup = render(
      serviceFor({
        owned: [ownedRow({ conflicts: ['fixed.slash'] })],
        catalog: [],
        fixedCatalog: [
          { id: 'fixed.slash', label: 'Slash command menu', keys: ['/'], bindings: [], group: 'menus' }
        ],
        describeBinding: () => ({ keys: [], conflicts: ['fixed.slash'] })
      })
    )
    assert.match(markup, /t:row\.conflict\(\{&quot;ids&quot;:&quot;Slash command menu&quot;\}\)/u)
    assert.doesNotMatch(markup, /fixed\.slash/u, 'the raw fixed id must not leak into the conflict text')
  })

})

/**
 * Build a keyboard-event double for the recorder.
 *
 * @param code - Physical key code.
 * @param options - Event fields.
 * @returns The event plus prevention counters.
 */
function keyEvent(code, options = {}) {
  const calls = { prevented: 0, stopped: 0 }
  return {
    code,
    key: options.key ?? code,
    ctrlKey: options.ctrlKey === true,
    altKey: options.altKey === true,
    shiftKey: options.shiftKey === true,
    metaKey: options.metaKey === true,
    repeat: options.repeat === true,
    preventDefault() {
      calls.prevented += 1
    },
    stopPropagation() {
      calls.stopped += 1
    },
    calls
  }
}

describe('shortcut recorder', () => {
  /**
   * Build a recorder plus its recorded commits and cancels.
   *
   * @param desktopChords - Whether the desktop chord rules apply.
   * @returns The recorder and recorded callbacks.
   */
  function recorderFor(desktopChords) {
    const commits = []
    const cancels = []
    const recorder = makeRecorder({
      onCommit: (binding, message) => commits.push({ binding, message }),
      onCancel: () => cancels.push(true),
      t: (key) => key,
      desktopChords
    })
    return { recorder, commits, cancels }
  }

  it('Web/Linux still requires a modifier and commits on keydown', () => {
    const { recorder, commits, cancels } = recorderFor(false)
    const bare = keyEvent('KeyE')
    recorder.keydown(bare)
    assert.deepEqual(commits, [{ binding: undefined, message: 'row.needsModifier' }])
    assert.equal(bare.calls.prevented, 1)
    assert.equal(bare.calls.stopped, 1)

    const second = recorderFor(false)
    const combo = keyEvent('KeyE', { ctrlKey: true })
    second.recorder.keydown(combo)
    assert.deepEqual(second.commits, [{ binding: { code: 'KeyE', modifiers: ['control'] }, message: undefined }])
    assert.deepEqual(cancels, [])
  })

  it('Desktop Windows/macOS commits a bare key on keyup, not keydown', () => {
    const { recorder, commits } = recorderFor(true)
    const down = keyEvent('KeyE')
    recorder.keydown(down)
    assert.equal(commits.length, 0, 'the keydown only starts the gesture')
    assert.equal(down.calls.prevented, 1)
    assert.equal(down.calls.stopped, 1)

    const up = keyEvent('KeyE')
    recorder.keyup(up)
    assert.deepEqual(commits, [{ binding: { code: 'KeyE', modifiers: [] }, message: undefined }])
    assert.equal(up.calls.prevented, 1)
    assert.equal(up.calls.stopped, 1)
  })

  it('Desktop commits an overlapping two-key chord when the first key is released', () => {
    const { recorder, commits } = recorderFor(true)
    recorder.keydown(keyEvent('ControlLeft', { ctrlKey: true }))
    recorder.keydown(keyEvent('KeyK', { ctrlKey: true }))
    recorder.keydown(keyEvent('KeyC', { ctrlKey: true }))
    assert.equal(commits.length, 0)
    recorder.keyup(keyEvent('KeyK', { ctrlKey: true }))
    assert.deepEqual(commits, [
      {
        binding: { code: 'KeyK', secondCode: 'KeyC', modifiers: ['control'] },
        message: undefined
      }
    ])
    recorder.keyup(keyEvent('KeyC', { ctrlKey: true }))
    assert.equal(commits.length, 1, 'a second keyup must not commit again')
  })

  it('Desktop treats sequential presses as a single-key binding', () => {
    const { recorder, commits } = recorderFor(true)
    recorder.keydown(keyEvent('KeyK'))
    recorder.keyup(keyEvent('KeyK'))
    assert.deepEqual(commits, [{ binding: { code: 'KeyK', modifiers: [] }, message: undefined }])
    recorder.keydown(keyEvent('KeyC'))
    recorder.keyup(keyEvent('KeyC'))
    assert.equal(commits.length, 1, 'the recorder is finished after the first release')
  })

  it('Desktop keeps the chord pending when the second key is released first', () => {
    const { recorder, commits } = recorderFor(true)
    recorder.keydown(keyEvent('KeyK', { altKey: true }))
    recorder.keydown(keyEvent('KeyC', { altKey: true }))
    recorder.keyup(keyEvent('KeyC', { altKey: true }))
    assert.equal(commits.length, 0)
    recorder.keyup(keyEvent('KeyK', { altKey: true }))
    assert.deepEqual(commits, [
      { binding: { code: 'KeyK', secondCode: 'KeyC', modifiers: ['alt'] }, message: undefined }
    ])
  })

  it('Desktop refuses a third non-modifier key and reports why', () => {
    const { recorder, commits } = recorderFor(true)
    recorder.keydown(keyEvent('KeyK'))
    recorder.keydown(keyEvent('KeyC'))
    const third = keyEvent('KeyD')
    recorder.keydown(third)
    assert.deepEqual(commits, [{ binding: undefined, message: 'row.tooManyKeys' }])
    assert.equal(third.calls.prevented, 1)
    assert.equal(third.calls.stopped, 1)
    recorder.keyup(keyEvent('KeyK'))
    assert.equal(commits.length, 1)
  })

  it('Desktop ignores modifier-only presses and auto-repeat', () => {
    const { recorder, commits } = recorderFor(true)
    recorder.keydown(keyEvent('ControlLeft', { ctrlKey: true }))
    recorder.keyup(keyEvent('ControlLeft', { ctrlKey: true }))
    assert.equal(commits.length, 0)

    recorder.keydown(keyEvent('KeyK', { ctrlKey: true }))
    const repeat = keyEvent('KeyK', { ctrlKey: true, repeat: true })
    recorder.keydown(repeat)
    assert.equal(repeat.calls.prevented, 1)
    assert.equal(repeat.calls.stopped, 1)
    recorder.keyup(keyEvent('KeyK', { ctrlKey: true }))
    assert.equal(commits.length, 1)
  })

  it('Escape and Tab cancel recording', () => {
    const first = recorderFor(true)
    const escape = keyEvent('Escape', { key: 'Escape' })
    first.recorder.keydown(escape)
    assert.deepEqual(first.cancels, [true])
    assert.equal(escape.calls.prevented, 1)
    assert.equal(escape.calls.stopped, 1)

    const second = recorderFor(true)
    const tab = keyEvent('Tab', { key: 'Tab' })
    second.recorder.keydown(tab)
    assert.deepEqual(second.cancels, [true])
    assert.equal(tab.calls.prevented, 0, 'Tab stays a navigation key')
  })
})

/**
 * Build a document double with a `<head>` and removable style elements.
 *
 * @returns The document double.
 */
function fakeDocument() {
  const head = {
    children: [],
    appendChild(node) {
      this.children.push(node)
      node.isConnected = true
    }
  }
  return {
    head,
    createElement(tag) {
      return {
        tag,
        dataset: {},
        textContent: '',
        isConnected: false,
        remove() {
          head.children = head.children.filter((child) => child !== this)
          this.isConnected = false
        }
      }
    }
  }
}

describe('settings page stylesheet', () => {
  it('uses the shipped switch thumb tokens so a checked switch stays legible in dark mode', () => {
    assert.match(STYLESHEET, /--dsw-alias-switch-thumb/u)
    assert.match(STYLESHEET, /--dsw-alias-label-primary-foreground/u)
    assert.doesNotMatch(STYLESHEET, /background:#fff/u, 'a white thumb vanishes on the near-white dark-mode brand track')
  })

  it('installs the page stylesheet and removes it when the page unmounts', () => {
    // DSH's renderer only removes the stylesheets it installed itself, so a
    // plugin that appends one and never removes it leaves its CSS behind after
    // being disabled — and keeps stale text after a live module replacement.
    const doc = fakeDocument()
    const release = injectStyles(doc)
    assert.equal(doc.head.children.length, 1)
    const [tag] = doc.head.children
    assert.equal(tag.dataset.plugin, 'dsh-keyboard-shortcut')
    assert.equal(tag.dataset.path, 'src/client/settings-page.js')
    assert.match(tag.textContent, /dshKbd_row/u)

    release()
    assert.equal(doc.head.children.length, 0, 'unmounting must take the CSS with it')
  })

  it('keeps one element while a second page is still mounted', () => {
    const doc = fakeDocument()
    const first = injectStyles(doc)
    const second = injectStyles(doc)
    assert.equal(doc.head.children.length, 1, 'one element per document, not one per page')

    first()
    assert.equal(doc.head.children.length, 1, 'the second page still needs the rules')
    second()
    assert.equal(doc.head.children.length, 0)
  })

  it('releases only once when a disposer is called twice', () => {
    const doc = fakeDocument()
    const release = injectStyles(doc)
    const other = injectStyles(doc)
    release()
    release()
    assert.equal(doc.head.children.length, 1, 'a double release must not remove another page\'s CSS')
    other()
    assert.equal(doc.head.children.length, 0)
  })
})

describe('describeFailure', () => {
  const t = (key, params) => (params === undefined ? `t:${key}` : `t:${key}(${JSON.stringify(params)})`)

  it('says nothing was wrong with a save that succeeded', () => {
    assert.equal(describeFailure({ status: 'saved' }, t), 't:status.failed')
  })

  it('names the commands holding a conflicting combination', () => {
    // The generic sentence is what made a refused combination look like a
    // broken button; a conflict has to name its owner.
    assert.equal(
      describeFailure({ status: 'conflict', conflicts: ['session.new'] }, t),
      't:row.conflict({"ids":"session.new"})'
    )
  })

  it('distinguishes a stale revision from a refused combination', () => {
    assert.equal(describeFailure({ status: 'stale' }, t), 't:status.stale')
    assert.equal(describeFailure({ status: 'write-failed' }, t), 't:status.writeFailed')
    assert.equal(describeFailure({ status: 'not-ready' }, t), 't:status.notReady')
    assert.equal(describeFailure({ status: 'unreadable' }, t), 't:status.unreadable')
  })

  it('maps a refusal reason to the reason, not to the generic sentence', () => {
    assert.equal(describeFailure({ status: 'refused', issue: 'reserved' }, t), 't:row.reserved')
    assert.equal(describeFailure({ status: 'refused', issue: 'modifier-required' }, t), 't:row.needsModifier')
    assert.equal(describeFailure({ status: 'refused', issue: 'unsupported-key' }, t), 't:row.unsupportedKey')
    assert.equal(describeFailure({ status: 'refused', issue: 'unsupported-browser' }, t), 't:row.unsupported')
  })

  it('treats a refused conflict from saveBinding as a conflict, not a generic failure', () => {
    assert.equal(
      describeFailure({ status: 'refused', issue: 'conflict', conflicts: ['session.new'] }, t),
      't:row.conflict({"ids":"session.new"})'
    )
  })

  it('passes conflict ids through the supplied label resolver', () => {
    assert.equal(
      describeFailure({ status: 'conflict', conflicts: ['session.new'] }, t, (id) => 'Name of ' + id),
      't:row.conflict({"ids":"Name of session.new"})'
    )
  })
})
