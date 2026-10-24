/**
 * Contract tests for the shell classification and the binding fallback.
 *
 * These two modules exist because of one fact about the DSH Desktop shell: it
 * is an Electron window composed over the Web client, and the shortcut service
 * classifies it as `web:<os>` because it publishes no `html[data-platform]`
 * marker. Everything here pins the consequences of that fact, because getting it
 * wrong is invisible — the plugin simply ships without its shortcuts.
 *
 * The reservation table is transcribed from `bindingIssue` in
 * `@deepseek-ai/dsh-client-shortcuts`, the way `key-codes.test.mjs` transcribes
 * its code whitelist, so a combination this plugin decides to take over has to
 * survive the real rule here first.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { readShell, desktopBindingIssue, desktopLegal, hijackIssue } from '../src/client/shell.js'
import {
  DEFAULT_BINDINGS,
  DEFAULTED_COMMANDS,
  fallbackBinding,
  bindingKey,
  gestureKey,
  normalizeBinding,
  presentKeys,
  candidateIssue,
  hasOverride,
  writeOverride,
  bindingFromEvent
} from '../src/client/bindings.js'
import { readBindings } from '../src/client/prefs.js'

/**
 * Build a document double carrying (or omitting) the platform marker.
 *
 * @param platform - `darwin`, `win32`, or `undefined` for no marker.
 * @returns The document double.
 */
function documentFor(platform) {
  return { documentElement: { dataset: platform === undefined ? {} : { platform } } }
}

describe('readShell', () => {
  it('classifies a marked Desktop window as desktop', () => {
    const shell = readShell({
      document: documentFor('darwin'),
      navigator: { platform: 'MacIntel' },
      window: {}
    })
    assert.equal(shell.runtime, 'desktop')
    assert.equal(shell.platform, 'macos')
    assert.equal(shell.profile, 'desktop:macos')
    assert.equal(shell.desktop, true)
    // A genuine Desktop service delivers these bindings itself.
    assert.equal(shell.selfDelivery, false)
  })

  it('classifies a browser as web', () => {
    const shell = readShell({
      document: documentFor(undefined),
      navigator: { platform: 'Win32', userAgent: 'Mozilla/5.0 Chrome/120' },
      window: { addEventListener() {} }
    })
    assert.equal(shell.runtime, 'web')
    assert.equal(shell.platform, 'windows')
    assert.equal(shell.desktop, false)
    assert.equal(shell.selfDelivery, false)
  })

  it('treats the packaged Desktop shell as a desktop application', () => {
    // This is the reported configuration: Electron over the Web client, no
    // platform marker, `window.dshDesktop` published by the preload. The
    // registry calls it `web:windows`, which is what breaks the shortcuts; the
    // plugin has to know better without lying to the registry.
    const shell = readShell({
      document: documentFor(undefined),
      navigator: { platform: 'Win32', userAgent: 'Mozilla/5.0 Chrome/120 Electron/30' },
      window: { dshDesktop: { protocolVersion: 1 } }
    })
    assert.equal(shell.runtime, 'web', 'the registry really does classify it as web')
    assert.equal(shell.platform, 'windows')
    assert.equal(shell.desktop, true, 'but it is an application window')
    assert.equal(shell.selfDelivery, true, 'so the plugin delivers its own shortcuts')
  })

  it('recognises an Electron shell from the user agent alone', () => {
    // The setup wizard publishes `dshDesktopSetup` instead of `dshDesktop`, and
    // a window created before the preload finished can briefly carry neither.
    const shell = readShell({
      document: documentFor(undefined),
      navigator: { platform: 'Win32', userAgent: 'Mozilla/5.0 Electron/30.0.0' },
      window: {}
    })
    assert.equal(shell.desktop, true)
    assert.equal(shell.selfDelivery, true)
  })

  it('survives a missing document', () => {
    const shell = readShell({ document: undefined, navigator: undefined, window: undefined })
    assert.equal(shell.runtime, 'web')
    assert.equal(shell.platform, 'linux')
    assert.equal(shell.desktop, false)
  })
})

describe('desktopBindingIssue', () => {
  const binding = (code, modifiers) => normalizeBinding({ code, modifiers }, 'windows')

  it('admits everything on Desktop Windows and macOS', () => {
    // Those two profiles short-circuit the reservation table entirely, which is
    // the only reason Ctrl+Q can be a default there.
    assert.equal(desktopBindingIssue(binding('KeyQ', ['control']), 'windows'), null)
    assert.equal(desktopBindingIssue(binding('KeyQ', ['control']), 'macos'), null)
    assert.equal(desktopBindingIssue(binding('KeyC', ['control']), 'windows'), null)
  })

  it('keeps the reservation table on Desktop Linux', () => {
    assert.equal(desktopBindingIssue(binding('KeyQ', ['control']), 'linux'), 'reserved')
    assert.equal(desktopBindingIssue(binding('KeyC', ['control']), 'linux'), 'reserved')
  })

  it('rejects a combination with no modifier', () => {
    assert.equal(desktopBindingIssue(binding('KeyA', []), 'windows'), null, 'Windows short-circuits')
    assert.equal(desktopBindingIssue(binding('KeyA', []), 'linux'), 'modifier-required')
  })

  it('reserves the combinations the registry reserves', () => {
    assert.equal(desktopBindingIssue(binding('KeyA', ['control']), 'linux'), 'reserved')
    assert.equal(desktopBindingIssue(binding('Tab', ['control']), 'linux'), 'reserved')
    assert.equal(desktopBindingIssue(binding('Enter', ['control']), 'linux'), 'reserved')
    assert.equal(desktopBindingIssue(binding('Enter', ['control', 'alt']), 'linux'), null)
  })
})

describe('desktopLegal', () => {
  it('admits every default this plugin declares', () => {
    // The table is the plugin's claim that a desktop window would accept these.
    // A typo in a default would otherwise be discovered only by a user whose
    // shortcut silently does nothing.
    for (const [id, profiles] of Object.entries(DEFAULT_BINDINGS)) {
      for (const [profile, declared] of Object.entries(profiles)) {
        const platform = profile.slice('desktop:'.length)
        const normalized = normalizeBinding(declared, platform)
        assert.equal(
          desktopLegal(normalized, platform),
          true,
          `${id} declares ${profile}, which a desktop window would refuse`
        )
      }
    }
  })

  it('mirrors the registry short-circuit on Desktop Windows and macOS', () => {
    // `desktopBindingIssue` answers exactly one question — would a genuine
    // Desktop service accept this? — and those two profiles accept everything.
    // Ctrl+C is admitted here even though the plugin must never take it; that
    // second question belongs to `hijackIssue`.
    assert.equal(desktopLegal(normalizeBinding({ code: 'KeyC', modifiers: ['control'] }, 'windows'), 'windows'), true)
    assert.equal(desktopLegal(normalizeBinding({ code: 'KeyC', modifiers: ['control'] }, 'linux'), 'linux'), false)
  })
})

describe('hijackIssue', () => {
  it('refuses a reserved combination on every platform, including Windows', () => {
    // This is the guard that keeps the plugin from stealing copy and paste.
    // It cannot reuse the registry's Desktop verdict, because that verdict
    // short-circuits to "allowed" on Windows and macOS — correct for a native
    // menu bridge, wrong for a plugin reading raw DOM events in a document where
    // Chromium implements those keys itself.
    for (const platform of ['windows', 'macos', 'linux']) {
      const normalized = normalizeBinding({ code: 'KeyC', modifiers: ['control'] }, platform)
      // `control` is the primary modifier on Windows and Linux, and a secondary
      // one on macOS; the reservation table names KeyC for the primary.
      const expected = platform === 'macos' ? null : 'reserved'
      assert.equal(hijackIssue(normalized, platform), expected, `Ctrl+C on ${platform}`)
    }
  })

  it('admits every default this plugin declares', () => {
    // The defaults have to survive the stricter guard too, or the plugin would
    // ship bindings it then refuses to deliver.
    for (const [id, profiles] of Object.entries(DEFAULT_BINDINGS)) {
      for (const [profile, declared] of Object.entries(profiles)) {
        const platform = profile.slice('desktop:'.length)
        const normalized = normalizeBinding(declared, platform)
        assert.equal(
          hijackIssue(normalized, platform),
          null,
          `${id} declares ${profile}, which the plugin may not deliver`
        )
      }
    }
  })

  it('admits the Web-inadmissible combinations it exists to rescue', () => {
    // These are exactly what the browser allowlist refuses in the Desktop shell,
    // and what this plugin must therefore carry.
    for (const [code, modifiers] of [
      ['KeyQ', ['control']],
      ['Digit1', ['control']],
      ['Digit2', ['control']],
      ['KeyA', ['alt']],
      ['KeyL', ['control']]
    ]) {
      assert.equal(hijackIssue({ code, modifiers }, 'windows'), null, `${code} must be deliverable`)
    }
  })

  it('refuses a combination with no modifier', () => {
    assert.equal(hijackIssue({ code: 'KeyA', modifiers: [] }, 'windows'), 'modifier-required')
  })
})

describe('fallbackBinding', () => {
  it('falls back to the declared default', () => {
    assert.deepEqual(fallbackBinding('keyboard-shortcut.effort-up', {}, 'windows'), {
      code: 'Digit2',
      modifiers: ['control']
    })
  })

  it('prefers a stored override', () => {
    const bindings = { 'keyboard-shortcut.effort-up': { code: 'KeyE', modifiers: ['control', 'shift'] } }
    assert.deepEqual(fallbackBinding('keyboard-shortcut.effort-up', bindings, 'windows'), {
      code: 'KeyE',
      modifiers: ['control', 'shift']
    })
  })

  it('treats a stored null as deliberately unbound, not as absent', () => {
    // `{}` means "use the default"; `{id: null}` means the user removed it. A
    // reader that confused the two would resurrect a binding the user cleared.
    assert.equal(fallbackBinding('keyboard-shortcut.effort-up', {}, 'windows') !== null, true)
    assert.equal(fallbackBinding('keyboard-shortcut.effort-up', { 'keyboard-shortcut.effort-up': null }, 'windows'), null)
  })

  it('reports no binding for a command with no default on this device', () => {
    // Ctrl+Q is deliberately unbound on Desktop Linux, where it is reserved.
    assert.equal(fallbackBinding('keyboard-shortcut.cycle-permission', {}, 'linux'), null)
  })
})

describe('bindingKey and gestureKey', () => {
  it('produce the same key for a stored binding and its gesture', () => {
    // This equality is what makes self-delivery match at all: the stored binding
    // is normalized once, the gesture arrives from a DOM event, and the two have
    // to agree.
    const binding = normalizeBinding({ code: 'KeyQ', modifiers: ['control', 'shift'] }, 'windows')
    const gesture = { code: 'KeyQ', control: true, shift: true, alt: false, meta: false }
    assert.equal(bindingKey(binding), gestureKey(gesture))
  })

  it('orders modifiers the way the registry does', () => {
    const binding = normalizeBinding({ code: 'KeyA', modifiers: ['shift', 'control', 'alt'] }, 'windows')
    assert.equal(bindingKey(binding), 'control+alt+shift+KeyA')
  })
})

describe('presentKeys', () => {
  it('interleaves plus signs on Windows', () => {
    assert.deepEqual(presentKeys({ code: 'KeyQ', modifiers: ['control'] }, 'windows'), ['Control', '+', 'Q'])
  })

  it('uses modifier symbols on macOS', () => {
    assert.deepEqual(presentKeys({ code: 'KeyQ', modifiers: ['control', 'shift'] }, 'macos'), ['⌃', '⇧', 'Q'])
  })

  it('spells modifiers out on Linux', () => {
    assert.deepEqual(presentKeys({ code: 'Digit1', modifiers: ['control'] }, 'linux'), ['Control', '1'])
  })

  it('renders punctuation the way the registry names it', () => {
    assert.deepEqual(presentKeys({ code: 'Slash', modifiers: ['control'] }, 'linux'), ['Control', '/'])
  })

  it('renders nothing for an unbound command', () => {
    assert.deepEqual(presentKeys(null, 'windows'), [])
  })
})

describe('candidateIssue', () => {
  it('refuses a combination with no modifier', () => {
    assert.equal(candidateIssue({ code: 'KeyA', modifiers: [] }, 'windows'), 'modifier-required')
  })

  it('refuses what a desktop window reserves', () => {
    assert.equal(candidateIssue({ code: 'KeyC', modifiers: ['control'] }, 'linux'), 'reserved')
  })

  it('accepts the combinations this plugin exists to rescue', () => {
    // These are exactly the ones the Web allowlist refuses in the Desktop shell.
    for (const [code, modifiers] of [
      ['KeyQ', ['control']],
      ['Digit1', ['control']],
      ['KeyA', ['alt']],
      ['KeyL', ['control']]
    ]) {
      assert.equal(candidateIssue({ code, modifiers }, 'windows'), null, `${code} should be acceptable`)
    }
  })
})

describe('bindingFromEvent', () => {
  it('records modifiers literally, never as primary', () => {
    // `primary` expands to Cmd on macOS, so a recorded Ctrl+Q would be stored as
    // Cmd+Q — the system quit shortcut.
    const recorded = bindingFromEvent({ code: 'KeyQ', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false }, 'macos')
    assert.deepEqual(recorded, { code: 'KeyQ', modifiers: ['control'] })
  })

  it('keeps Meta distinct from Control', () => {
    const recorded = bindingFromEvent({ code: 'KeyQ', ctrlKey: false, altKey: false, shiftKey: false, metaKey: true }, 'macos')
    assert.deepEqual(recorded, { code: 'KeyQ', modifiers: ['meta'] })
  })

  it('ignores a modifier-only press', () => {
    assert.equal(bindingFromEvent({ code: 'ControlLeft', ctrlKey: true }, 'windows'), undefined)
  })
})

describe('writeOverride and hasOverride', () => {
  it('records, clears, and resets an override', () => {
    const binding = { code: 'KeyE', modifiers: ['control'] }
    const set = writeOverride({}, 'keyboard-shortcut.effort-up', binding)
    assert.equal(hasOverride(set, 'keyboard-shortcut.effort-up'), true)
    assert.deepEqual(set['keyboard-shortcut.effort-up'], binding)

    const cleared = writeOverride(set, 'keyboard-shortcut.effort-up', null)
    assert.deepEqual(cleared['keyboard-shortcut.effort-up'], null)

    const reset = writeOverride(set, 'keyboard-shortcut.effort-up', 'reset')
    assert.equal(hasOverride(reset, 'keyboard-shortcut.effort-up'), false)
  })

  it('does not mutate the table it was given', () => {
    const original = { 'keyboard-shortcut.effort-up': { code: 'KeyE', modifiers: ['control'] } }
    writeOverride(original, 'keyboard-shortcut.effort-up', 'reset')
    assert.equal(Object.hasOwn(original, 'keyboard-shortcut.effort-up'), true)
  })
})

describe('readBindings', () => {
  it('keeps valid entries and drops malformed ones', () => {
    // A binding the user cannot see is worse than a missing one: it would
    // silently claim a combination.
    const read = readBindings({
      good: { code: 'KeyE', modifiers: ['control'] },
      unbound: null,
      noCode: { modifiers: ['control'] },
      noModifiers: { code: 'KeyE' },
      wrongModifiers: { code: 'KeyE', modifiers: [1] },
      notAnObject: 'KeyE'
    })
    assert.deepEqual(read, {
      good: { code: 'KeyE', modifiers: ['control'] },
      unbound: null
    })
  })

  it('reads a missing or hostile table as empty', () => {
    assert.deepEqual(readBindings(undefined), {})
    assert.deepEqual(readBindings(null), {})
    assert.deepEqual(readBindings([]), {})
    assert.deepEqual(readBindings('x'), {})
  })
})

describe('DEFAULTED_COMMANDS', () => {
  it('covers every command that declares a default', () => {
    assert.deepEqual([...DEFAULTED_COMMANDS].sort(), Object.keys(DEFAULT_BINDINGS).sort())
  })

  it('never declares a Web default, because the plugin cannot deliver one there', () => {
    // The registry validates Web defaults against the browser allowlist, and a
    // refused default takes the whole command down. These commands are
    // Desktop-only by design; a Web window is not where they are meant to work.
    for (const [id, profiles] of Object.entries(DEFAULT_BINDINGS)) {
      for (const profile of Object.keys(profiles)) {
        assert.ok(profile.startsWith('desktop:'), `${id} must not declare ${profile}`)
      }
    }
  })
})
