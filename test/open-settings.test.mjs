/**
 * Unit tests for the Ctrl+/ reconciliation, the settings-navigation path, and
 * the shortcut-reference modal close helper.
 *
 * The reconciliation writes into another command's binding, and the write order
 * is load-bearing: the preference layer rejects claiming a combination that is
 * still held, so the built-in must be cleared first. These tests pin that order,
 * the refusal to fight a user's own pinning, the wait for a late-registered
 * built-in, and the outcome contract.
 *
 * The outcome contract: a classification describes the *end state*, not whether
 * a write happened. `'done'` means the wanted state holds — by reading, by
 * writing, or by having already been written. That is what makes the function
 * safe to call repeatedly and on a timer.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  closeShortcutReference,
  openShortcutSection,
  reconcileShortcutKey,
  SECTION_ID
} from '../src/client/open-settings.js'

/** The combination under test, as the preference layer stores it. */
const PRIMARY_SLASH = { code: 'Slash', modifiers: ['control'] }

/** The same combination, as a fresh edit writes it. */
const CLAIM = { type: 'set', id: 'keyboard-shortcut.open', binding: { code: 'Slash', modifiers: ['primary'] } }

/** Clearing the built-in. */
const CLEAR = { type: 'set', id: 'shortcuts.open', binding: null }

/**
 * Build a context whose shortcut service records edits.
 *
 * @param rows - Catalog rows to publish.
 * @param options - Edit behaviour.
 * @returns The context, the recorded edits, and the mutable catalog state.
 */
function contextWith(rows, options = {}) {
  const edits = []
  const state = { rows: [...rows] }
  let revision = 0
  return {
    edits,
    state,
    context: {
      slots: { entries: () => [] },
      shortcuts: {
        catalog: { getSnapshot: () => state.rows, subscribe: () => () => {} },
        config: { getSnapshot: () => ({ status: options.status ?? 'ready', revision: `rev-${revision}` }) },
        async edit(operation) {
          edits.push(operation)
          revision += 1
          return { status: options.failWith ?? 'saved', snapshot: {} }
        }
      }
    }
  }
}

/**
 * Build one catalog row.
 *
 * @param id - Command id.
 * @param extra - Row fields.
 * @returns The row.
 */
function row(id, extra = {}) {
  return { id, binding: null, modified: false, keys: [], issue: null, conflicts: [], ...extra }
}

/** A row for this plugin's command, bound and marked as overridden. */
const MINE_BOUND = row('keyboard-shortcut.open', { binding: PRIMARY_SLASH, modified: true })

/** A row for the built-in at its shipped default. */
const BUILTIN_DEFAULT = row('shortcuts.open', { binding: PRIMARY_SLASH })

/** A row for the built-in already cleared by this plugin. */
const BUILTIN_CLEARED = row('shortcuts.open', { binding: null, modified: true })

describe('reconcileShortcutKey, takeover enabled', () => {
  it('claims the combination on a fresh install, clearing the built-in first', async () => {
    const { context, edits } = contextWith([row('keyboard-shortcut.open'), BUILTIN_DEFAULT])
    assert.equal(await reconcileShortcutKey(context, true), 'done')
    assert.deepEqual(edits, [CLEAR, CLAIM], 'the built-in must be released before the claim')
  })

  it('is idempotent once the wanted state holds', async () => {
    const { context, edits } = contextWith([MINE_BOUND, BUILTIN_CLEARED])
    assert.equal(await reconcileShortcutKey(context, true), 'done')
    assert.deepEqual(edits, [], 'a settled state must not write')
  })

  it('finishes a takeover interrupted after the claim', async () => {
    // Bound, but the built-in still holds the combination: the previous run
    // stopped between the two steps.
    const { context, edits } = contextWith([MINE_BOUND, BUILTIN_DEFAULT])
    assert.equal(await reconcileShortcutKey(context, true), 'done')
    assert.deepEqual(edits, [CLEAR])
  })

  it('finishes a takeover interrupted before the claim', async () => {
    const { context, edits } = contextWith([row('keyboard-shortcut.open'), BUILTIN_CLEARED])
    assert.equal(await reconcileShortcutKey(context, true), 'done')
    assert.deepEqual(edits, [CLAIM])
  })

  it('stands down when the user pinned the built-in to this combination', async () => {
    // Modified *and* still holding it: the user put it there on purpose.
    const { context, edits } = contextWith([
      row('keyboard-shortcut.open'),
      row('shortcuts.open', { binding: PRIMARY_SLASH, modified: true })
    ])
    assert.equal(await reconcileShortcutKey(context, true), 'skipped')
    assert.deepEqual(edits, [])
  })

  it('claims a combination the user freed by moving the built-in elsewhere', async () => {
    // The user rebound the reference to Ctrl+K. Ctrl+/ is now unoccupied, so
    // taking it costs them nothing — this is the case the earlier revision got
    // wrong by standing down.
    const { context, edits } = contextWith([
      row('keyboard-shortcut.open'),
      row('shortcuts.open', { binding: { code: 'KeyK', modifiers: ['primary'] }, modified: true })
    ])
    assert.equal(await reconcileShortcutKey(context, true), 'done')
    assert.deepEqual(edits, [CLAIM], 'the built-in must be left where the user put it')
  })

  it('waits for a late-registered built-in instead of claiming first', async () => {
    // The shortcut-reference plugin may register after this one. Claiming the
    // key while `shortcuts.open` is missing would leave both commands holding
    // it, so the reconciliation reports not-registered and writes nothing.
    const { context, edits, state } = contextWith([row('keyboard-shortcut.open')])
    assert.equal(await reconcileShortcutKey(context, true), 'not-registered')
    assert.deepEqual(edits, [], 'nothing may be written before the built-in exists')

    // Once the built-in appears, the same call clears it first, then claims.
    state.rows.push(BUILTIN_DEFAULT)
    assert.equal(await reconcileShortcutKey(context, true), 'done')
    assert.deepEqual(edits, [CLEAR, CLAIM])
  })

  it('clears a built-in that registered after this plugin had already claimed', async () => {
    // An earlier run could have claimed the key before the built-in mounted;
    // the late built-in's default would then conflict with our explicit
    // override. Reconciling must write the built-in's explicit null override.
    const { context, edits, state } = contextWith([MINE_BOUND])
    assert.equal(await reconcileShortcutKey(context, true), 'not-registered')
    assert.deepEqual(edits, [])
    state.rows.push(BUILTIN_DEFAULT)
    assert.equal(await reconcileShortcutKey(context, true), 'done')
    assert.deepEqual(edits, [CLEAR])
  })

  it('claims the combination when the built-in is unbound without an override', async () => {
    const { context, edits } = contextWith([row('keyboard-shortcut.open'), row('shortcuts.open', { binding: null })])
    assert.equal(await reconcileShortcutKey(context, true), 'done')
    assert.deepEqual(edits, [CLAIM])
  })

  it('does not treat a two-key chord containing Slash as the wanted binding', async () => {
    const chord = { code: 'Slash', secondCode: 'KeyK', modifiers: ['control'] }
    const { context, edits } = contextWith([
      row('keyboard-shortcut.open', { binding: chord, modified: true }),
      BUILTIN_DEFAULT
    ])
    assert.equal(await reconcileShortcutKey(context, true), 'done')
    assert.deepEqual(edits, [CLEAR, CLAIM], 'the chord must be replaced by the exact single-key binding')
  })
})

describe('reconcileShortcutKey, takeover disabled', () => {
  it('does nothing when no override exists', async () => {
    const { context, edits } = contextWith([row('keyboard-shortcut.open'), BUILTIN_DEFAULT])
    assert.equal(await reconcileShortcutKey(context, false), 'done')
    assert.deepEqual(edits, [])
  })

  it('restores both commands, releasing this plugin first', async () => {
    const { context, edits } = contextWith([MINE_BOUND, BUILTIN_CLEARED])
    assert.equal(await reconcileShortcutKey(context, false), 'done')
    assert.deepEqual(edits, [
      { type: 'reset', id: 'keyboard-shortcut.open' },
      { type: 'reset', id: 'shortcuts.open' }
    ])
    assert.equal(edits[0].id, 'keyboard-shortcut.open', 'releasing ours first avoids a transient conflict')
  })

  it('releases our override even when the built-in is not registered', async () => {
    const { context, edits } = contextWith([MINE_BOUND])
    assert.equal(await reconcileShortcutKey(context, false), 'done')
    assert.deepEqual(edits, [{ type: 'reset', id: 'keyboard-shortcut.open' }])
  })

  it('reports a refused restore', async () => {
    const { context } = contextWith([MINE_BOUND, BUILTIN_CLEARED], { failWith: 'conflict' })
    assert.equal(await reconcileShortcutKey(context, false), 'conflict')
  })
})

describe('reconcileShortcutKey, not ready', () => {
  it('reports an unregistered command so the caller retries', async () => {
    const { context } = contextWith([BUILTIN_DEFAULT])
    assert.equal(await reconcileShortcutKey(context, true), 'not-registered')
  })

  it('reports an unavailable catalog rather than throwing', async () => {
    const context = { shortcuts: { catalog: { getSnapshot: () => undefined } } }
    assert.equal(await reconcileShortcutKey(context, true), 'unavailable')
  })

  it('surfaces an unreadable preference document without writing', async () => {
    const { context, edits } = contextWith([row('keyboard-shortcut.open'), BUILTIN_DEFAULT], {
      status: 'unreadable'
    })
    assert.equal(await reconcileShortcutKey(context, true), 'unreadable')
    assert.deepEqual(edits, [])
  })

  it('surfaces a refused write', async () => {
    const { context } = contextWith([row('keyboard-shortcut.open'), BUILTIN_DEFAULT], { failWith: 'conflict' })
    assert.equal(await reconcileShortcutKey(context, true), 'conflict')
  })
})

describe('openShortcutSection', () => {
  it('uses the public settingsNavigation service and ignores the old slot handle', async () => {
    const calls = []
    const ctx = {
      get(name) {
        if (name === 'settingsNavigation') {
          return {
            open: (target) => {
              calls.push(target)
            }
          }
        }
        return undefined
      },
      slots: {
        entries() {
          throw new Error('the old sidebar.settings store handle must not be read')
        }
      }
    }
    assert.equal(await openShortcutSection(ctx), true)
    assert.deepEqual(calls, [{ section: SECTION_ID }])
  })

  it('returns false silently when the Settings shell is not mounted', async () => {
    const ctx = {
      get: () => undefined,
      slots: {
        entries() {
          throw new Error('the old slot fallback must be gone')
        }
      }
    }
    assert.equal(await openShortcutSection(ctx), false)
  })

  it('returns false when the navigation service has no open function', async () => {
    const ctx = { get: (name) => (name === 'settingsNavigation' ? {} : undefined) }
    assert.equal(await openShortcutSection(ctx), false)
  })
})

describe('closeShortcutReference', () => {
  /**
   * Build a fake document exposing one shortcut-reference panel.
   *
   * @param options - Dispatch return value and whether the panel exists.
   * @returns The document double plus recorded calls.
   */
  function fakeDocument(options = {}) {
    const calls = { events: [], clicks: 0 }
    const closeButton = {
      click() {
        calls.clicks += 1
      }
    }
    const panel = {
      querySelector: (selector) => (selector.includes('button') ? closeButton : null)
    }
    const doc = {
      defaultView: {
        KeyboardEvent: class FakeKeyboardEvent {
          constructor(type, init) {
            this.type = type
            this.key = init.key
            this.bubbles = init.bubbles
            this.cancelable = init.cancelable
          }
        }
      },
      querySelector: (selector) =>
        selector === '[data-shortcut-modal="shortcuts"]' && options.present !== false ? panel : null,
      dispatchEvent: (event) => {
        calls.events.push(event)
        return options.consumed === false ? true : false
      }
    }
    return { doc, calls }
  }

  it('dispatches an Escape keydown on document when the reference panel is open', () => {
    const { doc, calls } = fakeDocument()
    assert.equal(closeShortcutReference(doc), true)
    assert.equal(calls.events.length, 1)
    assert.equal(calls.events[0].key, 'Escape')
    assert.equal(calls.events[0].bubbles, true)
    assert.equal(calls.events[0].cancelable, true)
    assert.equal(calls.clicks, 0, 'the close button is only a fallback')
  })

  it('clicks the panel close button when the Escape dispatch was not consumed', () => {
    const { doc, calls } = fakeDocument({ consumed: false })
    assert.equal(closeShortcutReference(doc), true)
    assert.equal(calls.events.length, 1)
    assert.equal(calls.clicks, 1)
  })

  it('returns false when no reference panel is open', () => {
    const { doc, calls } = fakeDocument({ present: false })
    assert.equal(closeShortcutReference(doc), false)
    assert.equal(calls.events.length, 0)
    assert.equal(calls.clicks, 0)
  })

  it('returns false without a document', () => {
    assert.equal(closeShortcutReference(null), false)
  })
})
