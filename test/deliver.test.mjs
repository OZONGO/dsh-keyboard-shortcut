/**
 * Unit tests for the self-delivery rules.
 *
 * `deliver.js` decides which raw strokes belong to this plugin, and the cost of
 * getting it wrong is asymmetric: a stroke it takes by mistake steals a key from
 * the composer or the terminal, while a stroke it ignores leaves a shortcut
 * silently dead. The rules are therefore tested directly rather than only
 * through activation.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { buildDeliveryTable, matchDelivery, installDelivery } from '../src/client/deliver.js'
import { normalizeBinding } from '../src/client/bindings.js'

/** A delivery entry for Ctrl+Q. */
const ENTRY = {
  id: 'keyboard-shortcut.cycle-permission',
  binding: normalizeBinding({ code: 'KeyQ', modifiers: ['control'] }, 'windows'),
  regions: ['page', 'editable'],
  modals: []
}

/**
 * Build a raw input payload.
 *
 * @param gesture - Gesture overrides.
 * @param context - Context overrides.
 * @returns The payload.
 */
function input(gesture = {}, context = {}) {
  return {
    type: 'keydown',
    gesture: {
      composing: false,
      defaultPrevented: false,
      alt: false,
      control: false,
      meta: false,
      shift: false,
      ...gesture
    },
    context: { modal: null, region: 'page', ...context },
    consume: () => {}
  }
}

/**
 * Build a one-entry table.
 *
 * @returns The table.
 */
function table() {
  return buildDeliveryTable([ENTRY])
}

describe('buildDeliveryTable', () => {
  it('keys entries by their combination', () => {
    const built = table()
    assert.equal(built.size, 1)
    assert.equal(built.get('control+KeyQ'), ENTRY)
  })

  it('drops an unbound entry rather than claiming an empty key', () => {
    // An empty key would match every gesture with no modifiers and no code.
    const built = buildDeliveryTable([{ ...ENTRY, binding: null }])
    assert.equal(built.size, 0)
  })
})

describe('matchDelivery', () => {
  it('matches the bound combination', () => {
    assert.equal(matchDelivery(input({ code: 'KeyQ', control: true }), table()), ENTRY)
  })

  it('ignores the same key without its modifier', () => {
    // Ctrl+Q is a shortcut; Q is a letter the user is typing.
    assert.equal(matchDelivery(input({ code: 'KeyQ' }), table()), undefined)
  })

  it('ignores an extra modifier', () => {
    assert.equal(matchDelivery(input({ code: 'KeyQ', control: true, shift: true }), table()), undefined)
  })

  it('ignores a keyup', () => {
    assert.equal(matchDelivery({ ...input({ code: 'KeyQ', control: true }), type: 'keyup' }, table()), undefined)
  })

  it('ignores a stroke another handler already consumed', () => {
    // `defaultPrevented` means someone above already acted on it.
    assert.equal(
      matchDelivery(input({ code: 'KeyQ', control: true, defaultPrevented: true }), table()),
      undefined
    )
  })

  it('ignores a stroke that is still composing', () => {
    // An IME owns the keyboard mid-composition; acting on the raw key would
    // interrupt the word being typed.
    assert.equal(matchDelivery(input({ code: 'KeyQ', control: true, composing: true }), table()), undefined)
  })

  it('ignores a repeated stroke', () => {
    assert.equal(matchDelivery(input({ code: 'KeyQ', control: true, repeat: true }), table()), undefined)
  })

  it('ignores a terminal', () => {
    // A terminal forwards its own keys to the process running in it.
    assert.equal(matchDelivery(input({ code: 'KeyQ', control: true }, { region: 'terminal' }), table()), undefined)
  })

  it('honours the region list', () => {
    assert.equal(matchDelivery(input({ code: 'KeyQ', control: true }, { region: 'editable' }), table()), ENTRY)
    const pageOnly = buildDeliveryTable([{ ...ENTRY, regions: ['page'] }])
    assert.equal(matchDelivery(input({ code: 'KeyQ', control: true }, { region: 'editable' }), pageOnly), undefined)
  })

  it('ignores a stroke inside a modal the command did not opt into', () => {
    // A dialog owns the keyboard; a shortcut firing behind it would act on a
    // surface the user cannot see.
    assert.equal(matchDelivery(input({ code: 'KeyQ', control: true }, { modal: 'settings' }), table()), undefined)
  })

  it('honours the modal list', () => {
    const opted = buildDeliveryTable([{ ...ENTRY, modals: ['settings'] }])
    assert.equal(
      matchDelivery(input({ code: 'KeyQ', control: true }, { modal: 'settings' }), opted)?.id,
      ENTRY.id
    )
    assert.equal(matchDelivery(input({ code: 'KeyQ', control: true }, { modal: 'other' }), opted), undefined)
  })

  it('survives a payload with no gesture or context', () => {
    assert.equal(matchDelivery({ type: 'keydown' }, table()), undefined)
    assert.equal(matchDelivery(undefined, table()), undefined)
    assert.equal(matchDelivery(null, table()), undefined)
  })
})

describe('installDelivery', () => {
  it('consumes the stroke before running the action', () => {
    // Consuming first is what stops the composer from also seeing the key.
    const order = []
    let listener
    const shortcuts = {
      observeFixedInput(fn) {
        listener = fn
        return () => {}
      }
    }
    installDelivery(shortcuts, table, (id) => order.push(`run:${id}`))
    listener({
      ...input({ code: 'KeyQ', control: true }),
      consume: () => order.push('consume')
    })
    assert.deepEqual(order, ['consume', 'run:keyboard-shortcut.cycle-permission'])
  })

  it('reads the table per stroke, so a rebind takes effect immediately', () => {
    let listener
    let current = table()
    const shortcuts = {
      observeFixedInput(fn) {
        listener = fn
        return () => {}
      }
    }
    const ran = []
    installDelivery(shortcuts, () => current, (id) => ran.push(id))

    listener(input({ code: 'KeyQ', control: true }))
    assert.deepEqual(ran, ['keyboard-shortcut.cycle-permission'])

    current = buildDeliveryTable([])
    listener(input({ code: 'KeyQ', control: true }))
    assert.equal(ran.length, 1, 'the stale binding must not fire again')
  })

  it('does nothing when the service has no raw-input hook', () => {
    assert.equal(typeof installDelivery({}, table, () => {}), 'function')
    assert.equal(typeof installDelivery(undefined, table, () => {}), 'function')
  })
})
