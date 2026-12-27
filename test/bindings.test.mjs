/**
 * Contract tests for the declared defaults, the device profile, and the
 * normalization of a recorded combination.
 *
 * The shell-classification and fallback-table cases that used to live here are
 * gone with the code they pinned: DSH 0.4.0 classifies the window itself and
 * owns every binding, including two-key chords (`secondCode`) and fixed
 * actions. What is left is what the registry is handed.
 *
 * The default table is the plugin's whole shortcut surface, so a typo in it
 * would only ever be noticed by a user whose key silently does nothing. These
 * cases keep it inside the registry's accepted shape: a patterned key code, at
 * least one modifier, and a Desktop profile only.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { DEFAULT_BINDINGS, DEFAULTED_COMMANDS, normalizeBinding } from '../src/client/bindings.js'
import { readPlatform } from '../src/client/platform.js'

/**
 * The registry's patterned key codes.
 *
 * Transcribed from `@deepseek-ai/dsh-client-shortcuts`: every declared code is
 * either one of these patterns or one of the fixed named keys, and the named set
 * contains no key this plugin declares.
 */
const PATTERNED_CODE = /^(Key[A-Z]|Digit[0-9]|F([1-9]|1[0-9]|2[0-4]))$/u

describe('readPlatform', () => {
  it('resolves the profiles the registry resolves', () => {
    assert.equal(readPlatform({ navigator: { platform: 'MacIntel' } }), 'macos')
    assert.equal(readPlatform({ navigator: { platform: 'Win32' } }), 'windows')
    assert.equal(readPlatform({ navigator: { platform: 'Linux x86_64' } }), 'linux')
  })

  it('resolves linux when the navigator cannot be read', () => {
    // A device string the registry cannot classify resolves linux there too, so
    // this keeps the two classifications identical rather than inventing one.
    assert.equal(readPlatform({ navigator: undefined }), 'linux')
    assert.equal(readPlatform({ navigator: {} }), 'linux')
    assert.equal(readPlatform({ navigator: { get platform() { throw new Error('denied') } } }), 'linux')
  })
})

describe('normalizeBinding', () => {
  it('orders modifiers the way the registry does', () => {
    const binding = normalizeBinding({ code: 'KeyA', modifiers: ['meta', 'shift', 'control', 'alt'] }, 'windows')
    assert.deepEqual(binding, { code: 'KeyA', modifiers: ['control', 'alt', 'shift', 'meta'] })
  })

  it('preserves secondCode and sorts both codes the way the registry does', () => {
    assert.deepEqual(
      normalizeBinding({ code: 'KeyK', secondCode: 'KeyC', modifiers: ['shift', 'control'] }, 'windows'),
      { code: 'KeyC', secondCode: 'KeyK', modifiers: ['control', 'shift'] }
    )
    assert.deepEqual(
      normalizeBinding({ code: 'KeyC', secondCode: 'KeyK', modifiers: ['control'] }, 'windows'),
      { code: 'KeyC', secondCode: 'KeyK', modifiers: ['control'] }
    )
    assert.deepEqual(normalizeBinding({ code: 'KeyK', secondCode: 'Digit2', modifiers: [] }, 'windows'), {
      code: 'Digit2',
      secondCode: 'KeyK',
      modifiers: []
    })
  })

  it('keeps a duplicate code for describeBinding to reject instead of dropping it', () => {
    assert.deepEqual(normalizeBinding({ code: 'KeyK', secondCode: 'KeyK', modifiers: ['control'] }, 'windows'), {
      code: 'KeyK',
      secondCode: 'KeyK',
      modifiers: ['control']
    })
  })

  it('expands primary per platform', () => {
    assert.deepEqual(normalizeBinding({ code: 'Slash', modifiers: ['primary'] }, 'windows'), {
      code: 'Slash',
      modifiers: ['control']
    })
    assert.deepEqual(normalizeBinding({ code: 'Slash', modifiers: ['primary'] }, 'macos'), {
      code: 'Slash',
      modifiers: ['meta']
    })
    assert.deepEqual(normalizeBinding({ code: 'Slash', secondCode: 'KeyK', modifiers: ['primary'] }, 'macos'), {
      code: 'KeyK',
      secondCode: 'Slash',
      modifiers: ['meta']
    })
  })

  it('drops modifiers it does not recognize', () => {
    assert.deepEqual(normalizeBinding({ code: 'KeyQ', modifiers: ['control', 'hyper'] }, 'windows'), {
      code: 'KeyQ',
      modifiers: ['control']
    })
  })

  it('passes an unbound command through as null', () => {
    assert.equal(normalizeBinding(null, 'windows'), null)
    assert.equal(normalizeBinding(undefined, 'windows'), null)
  })

  it('does not mutate the binding it was given', () => {
    const original = { code: 'KeyQ', secondCode: 'KeyW', modifiers: ['shift', 'control'] }
    normalizeBinding(original, 'windows')
    assert.deepEqual(original.modifiers, ['shift', 'control'])
    assert.equal(original.code, 'KeyQ')
    assert.equal(original.secondCode, 'KeyW')
  })
})

describe('DEFAULT_BINDINGS', () => {
  it('declares only Desktop profiles', () => {
    // The registry validates a default against all six profiles and refuses a
    // Web default the browser owns, which would take the whole command down. A
    // Web window ships these commands unbound and rebindable instead.
    for (const [id, profiles] of Object.entries(DEFAULT_BINDINGS)) {
      for (const profile of Object.keys(profiles)) {
        assert.ok(profile.startsWith('desktop:'), `${id} must not declare ${profile}`)
      }
    }
  })

  it('declares a code the registry accepts and at least one modifier', () => {
    for (const [id, profiles] of Object.entries(DEFAULT_BINDINGS)) {
      for (const [profile, declared] of Object.entries(profiles)) {
        assert.match(declared.code, PATTERNED_CODE, `${id} declares ${profile} with code ${declared.code}`)
        assert.equal(declared.secondCode, undefined, `${id} declares ${profile} with an unexpected secondCode`)
        assert.ok(
          Array.isArray(declared.modifiers) && declared.modifiers.length > 0,
          `${id} declares ${profile} without a modifier`
        )
      }
    }
  })

  it('writes control literally, so macOS keeps Ctrl+Q rather than Cmd+Q', () => {
    // `primary` would expand to Cmd on macOS, which is the system quit shortcut.
    for (const profiles of Object.values(DEFAULT_BINDINGS)) {
      for (const declared of Object.values(profiles)) {
        assert.ok(!declared.modifiers.includes('primary'))
      }
    }
  })
})

describe('DEFAULTED_COMMANDS', () => {
  it('covers every command that declares a default', () => {
    assert.deepEqual([...DEFAULTED_COMMANDS].sort(), Object.keys(DEFAULT_BINDINGS).sort())
  })
})
