/**
 * @module dsh-keyboard-shortcut/bindings
 *
 * Every binding this plugin owns, and how it is delivered.
 *
 * ## Two delivery paths
 *
 * A DSH Desktop window built over the Web client is classified as `web:<os>`
 * by the shortcut registry — `shell.js` explains why — and that classification
 * is not cosmetic: `ShortcutPersistence.edit` re-validates every write with
 * `bindingIssue(binding, 'web', platform)`, so a combination the browser
 * allowlist refuses can never be stored, whichever plugin asks.
 * <kbd>Ctrl</kbd>+<kbd>Q</kbd>, <kbd>Ctrl</kbd>+<kbd>1</kbd>,
 * <kbd>Ctrl</kbd>+<kbd>2</kbd>, <kbd>Alt</kbd>+<kbd>A</kbd> and
 * <kbd>Ctrl</kbd>+<kbd>L</kbd> are all refused there. That single fact explains
 * both reported defects: the `desktop:*` defaults resolve to nothing, so the
 * shortcuts ship unbound, and recording one back reports "the application did
 * not accept the change" because the registry rejects the write.
 *
 * The registry is still the right owner whenever it *can* hold a combination:
 * it deduplicates, it renders the application's shortcut reference, and other
 * plugins can see the row. So the fallback is a fallback, not a replacement:
 *
 * - {@link DEFAULT_BINDINGS} is declared to the registry as `desktop:*`
 *   defaults, which a genuine Desktop service binds natively;
 * - a combination the registry accepts is written there and delivered by it;
 * - a combination it refuses *only* because this window is misclassified is
 *   stored in this plugin's own preference document and delivered from the raw
 *   input stream (`deliver.js`).
 *
 * One press can never run an action twice, because a command is self-delivered
 * only while the registry holds no binding for it.
 *
 * ## Why the fallback table is device-local
 *
 * It sits in this plugin's preference document (`prefs.js`) beside the switches,
 * for the same reason those do: the bindings it mirrors are already device-local
 * (`localStorage` on Web, `userData/keybindings.json` under Electron), and the
 * Host half of this package stays a no-op.
 */

import { desktopBindingIssue } from './shell.js'

/** Modifier names in the order the registry normalizes them. */
const MODIFIER_ORDER = ['control', 'alt', 'shift', 'meta']

/** Key labels the registry substitutes for punctuation. */
const KEY_NAMES = {
  Slash: '/',
  Comma: ',',
  Period: '.',
  Backslash: '\\',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Semicolon: ';',
  Quote: "'",
  Enter: 'Enter',
  Escape: 'Esc',
  Space: 'Space',
  Tab: 'Tab',
  Backspace: 'Backspace',
  Delete: 'Delete',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→'
}

/**
 * The declared defaults, exactly as the registry receives them.
 *
 * Single source of truth: `index.js` hands these to `ctx.shortcuts.register`,
 * and {@link fallbackBinding} reads the same table when the registry cannot
 * hold them. Duplicating it would let the two paths drift.
 *
 * `control` is written literally rather than as `primary` throughout, so macOS
 * gets <kbd>Ctrl</kbd>+<kbd>Q</kbd> and not <kbd>Cmd</kbd>+<kbd>Q</kbd>, which
 * is the system quit shortcut.
 *
 * `keyboard-shortcut.open` has no default on purpose: the built-in
 * `shortcuts.open` already owns <kbd>Ctrl</kbd>+<kbd>/</kbd>, and two commands
 * cannot both default to one combination. It is claimed through the preference
 * layer instead (`open-settings.js`).
 *
 * @type {Record<string, Record<string, {code: string, modifiers: string[]}>>}
 */
export const DEFAULT_BINDINGS = {
  'keyboard-shortcut.cycle-permission': {
    'desktop:windows': { code: 'KeyQ', modifiers: ['control'] },
    'desktop:macos': { code: 'KeyQ', modifiers: ['control'] }
  },
  'keyboard-shortcut.effort-down': {
    'desktop:windows': { code: 'Digit1', modifiers: ['control'] },
    'desktop:macos': { code: 'Digit1', modifiers: ['control'] },
    'desktop:linux': { code: 'Digit1', modifiers: ['control'] }
  },
  'keyboard-shortcut.effort-up': {
    'desktop:windows': { code: 'Digit2', modifiers: ['control'] },
    'desktop:macos': { code: 'Digit2', modifiers: ['control'] },
    'desktop:linux': { code: 'Digit2', modifiers: ['control'] }
  },
  'keyboard-shortcut.status-page': {
    'desktop:windows': { code: 'KeyA', modifiers: ['alt'] },
    'desktop:macos': { code: 'KeyA', modifiers: ['alt'] },
    'desktop:linux': { code: 'KeyA', modifiers: ['alt'] }
  },
  'keyboard-shortcut.toggle-todos': {
    'desktop:windows': { code: 'KeyL', modifiers: ['control'] },
    'desktop:macos': { code: 'KeyL', modifiers: ['control'] },
    'desktop:linux': { code: 'KeyL', modifiers: ['control'] }
  }
}

/** Command ids that carry a declared default. */
export const DEFAULTED_COMMANDS = Object.keys(DEFAULT_BINDINGS)

/**
 * Expand `primary` and sort modifiers the way the registry does.
 *
 * @param binding - A declared binding, or `null`.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns The normalized binding, or `null` for "unbound".
 */
export function normalizeBinding(binding, platform) {
  if (binding === null || binding === undefined) return null
  const expanded = new Set(
    (Array.isArray(binding.modifiers) ? binding.modifiers : []).map((modifier) =>
      modifier === 'primary' ? (platform === 'macos' ? 'meta' : 'control') : modifier
    )
  )
  return {
    code: binding.code,
    modifiers: MODIFIER_ORDER.filter((modifier) => expanded.has(modifier))
  }
}

/**
 * Build the comparison key the registry uses for a normalized binding.
 *
 * @param binding - A normalized binding.
 * @returns The key, or an empty string for an unbound command.
 */
export function bindingKey(binding) {
  if (binding === null || binding === undefined) return ''
  return [...binding.modifiers, binding.code].join('+')
}

/**
 * Build the same key from a live gesture.
 *
 * `KeyboardEvent` spells the flags differently from a stored binding, so the
 * translation lives here rather than at the call site.
 *
 * @param gesture - `{code, control, alt, shift, meta}` from a keydown.
 * @returns The key.
 */
export function gestureKey(gesture) {
  if (gesture === undefined || gesture === null) return ''
  const modifiers = MODIFIER_ORDER.filter((modifier) => gesture[modifier] === true)
  return [...modifiers, gesture.code].join('+')
}

/**
 * Resolve the binding this plugin would deliver for one command.
 *
 * An explicit override in the preference table wins, then the declared default
 * for the device. An override of `null` means "deliberately unbound" and is not
 * the same as an absent override.
 *
 * @param id - Command id.
 * @param bindings - The stored override table.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns The normalized binding, or `null`.
 */
export function fallbackBinding(id, bindings, platform) {
  if (bindings !== null && typeof bindings === 'object' && Object.hasOwn(bindings, id)) {
    return normalizeBinding(bindings[id], platform)
  }
  return normalizeBinding(DEFAULT_BINDINGS[id]?.[`desktop:${platform}`] ?? null, platform)
}

/**
 * Report whether a command carries a stored override.
 *
 * @param bindings - The stored table.
 * @param id - Command id.
 * @returns Whether the user changed this command's fallback binding.
 */
export function hasOverride(bindings, id) {
  return bindings !== null && typeof bindings === 'object' && Object.hasOwn(bindings, id)
}

/**
 * Store or clear one override.
 *
 * @param bindings - The current table; not mutated.
 * @param id - Command id.
 * @param binding - A normalized binding, `null` to unbind, or `'reset'` to drop
 * the override and fall back to the declared default.
 * @returns The next table.
 */
export function writeOverride(bindings, id, binding) {
  const next = { ...(bindings ?? {}) }
  if (binding === 'reset') delete next[id]
  else next[id] = binding
  return next
}

/**
 * Present a binding as the keycap labels the application uses.
 *
 * Transcribed from the registry's `presentBinding` so a self-delivered row
 * looks exactly like a registry row: Windows interleaves literal plus signs,
 * macOS uses its modifier symbols, and Linux spells the modifiers out.
 *
 * @param binding - A normalized binding, or `null`.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns The labels; empty for an unbound command.
 */
export function presentKeys(binding, platform) {
  if (binding === null || binding === undefined) return []
  const key = KEY_NAMES[binding.code] ?? binding.code.replace(/^(Key|Digit)/u, '')
  const symbols =
    platform === 'macos'
      ? { control: '⌃', alt: '⌥', shift: '⇧', meta: '⌘' }
      : { control: 'Control', alt: 'Alt', shift: 'Shift', meta: 'Meta' }
  const labels = [...binding.modifiers.map((modifier) => symbols[modifier]), key]
  return platform === 'windows'
    ? labels.flatMap((label, index) => (index === 0 ? [label] : ['+', label]))
    : labels
}

/**
 * Turn a recorded combination into the binding this plugin should store.
 *
 * @param event - A `keydown` event, or a `{code, modifiers}` pair.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns The normalized binding, or `undefined` for a modifier-only press.
 */
export function bindingFromEvent(event, platform) {
  if (event === undefined || event === null || typeof event.code !== 'string') return undefined
  if (/^(Control|Alt|Shift|Meta)(Left|Right)$/u.test(event.code)) return undefined
  if (Array.isArray(event.modifiers)) return normalizeBinding(event, platform)
  const modifiers = []
  if (event.ctrlKey) modifiers.push('control')
  if (event.altKey) modifiers.push('alt')
  if (event.shiftKey) modifiers.push('shift')
  if (event.metaKey) modifiers.push('meta')
  return normalizeBinding({ code: event.code, modifiers }, platform)
}

/**
 * Classify a candidate combination for this window.
 *
 * The answer decides *where* a recorded binding is stored: `null` means the
 * registry will take it, and any other value means the plugin must hold it
 * itself — but only if the plugin is allowed to take the combination at all.
 * That second question is {@link mayHijack}'s, not this one's: a combination a
 * browser needs (<kbd>Ctrl</kbd>+<kbd>C</kbd>, <kbd>Ctrl</kbd>+<kbd>V</kbd>, …)
 * is refused outright rather than hijacked, and this function deliberately does
 * not decide that.
 *
 * @param binding - A declared or normalized binding.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns `null` when acceptable, otherwise `modifier-required` or a
 * registry reason such as `reserved`.
 */
export function candidateIssue(binding, platform) {
  if (binding === null || binding === undefined) return null
  const normalized = normalizeBinding(binding, platform)
  if (normalized.modifiers.length === 0) return 'modifier-required'
  return desktopBindingIssue(normalized, platform)
}

export { KEY_NAMES, MODIFIER_ORDER }
