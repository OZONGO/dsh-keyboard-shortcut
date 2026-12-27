/**
 * @module dsh-keyboard-shortcut/bindings
 *
 * The bindings this plugin declares, and how a recorded combination is
 * normalized before it is stored.
 *
 * ## The registry owns storage and delivery
 *
 * `@deepseek-ai/dsh-client-shortcuts` is the single owner of every binding here:
 * {@link DEFAULT_BINDINGS} is handed to `ctx.shortcuts.register` as the
 * command's defaults, a recorded combination is written through
 * `ctx.shortcuts.edit`, and the registry delivers the key. Nothing in this
 * package listens for a shortcut key itself.
 *
 * DSH 0.4.0 extends a binding with an optional `secondCode` for a two-key
 * chord and publishes fixed actions through `ctx.shortcuts.fixedCatalog`.
 * {@link normalizeBinding} mirrors the registry's canonical shape — both codes
 * sorted, `primary` expanded, modifiers ordered `control, alt, shift, meta` —
 * while code validation stays with the registry: an unknown or duplicate code
 * makes `ctx.shortcuts.describeBinding` throw, which the page classifies as
 * `unsupported-key`. This plugin supports the 0.4.x line only; the older
 * fallback delivery path below is historical context, not a compatibility
 * branch.
 *
 * That was not always true. Until DSH 0.3.0 the packaged Desktop window carried
 * no `html[data-platform]` marker, so the registry classified a real desktop
 * application as `web:<os>`, its `desktop:*` defaults never resolved, and the
 * plugin had to deliver those combinations from raw keydown events. DSH 0.3.0
 * marks the document from its preload and provides the native keyboard bridge,
 * so the registry classifies the window correctly and that second delivery path
 * — and the mirrored reservation table it needed — is gone. `docs/design.md`
 * records the reasoning.
 *
 * ## Why the defaults are desktop-only
 *
 * Every declared default is a `desktop:*` profile. The registry validates
 * defaults against all six profiles on registration and refuses a `web:*`
 * default a browser owns — <kbd>Ctrl</kbd>+<kbd>Q</kbd>, <kbd>Ctrl</kbd>+
 * <kbd>1</kbd>/<kbd>2</kbd>, <kbd>Alt</kbd>+<kbd>A</kbd> and
 * <kbd>Ctrl</kbd>+<kbd>L</kbd> are all refused there — so a Web window ships
 * these commands unbound instead of shipping a default that cannot work. They
 * stay rebindable in that window.
 *
 * `control` is written literally rather than as `primary` throughout, so macOS
 * gets <kbd>Ctrl</kbd>+<kbd>Q</kbd> and not <kbd>Cmd</kbd>+<kbd>Q</kbd>, which
 * is the system quit shortcut.
 *
 * `keyboard-shortcut.open` has no default on purpose: the built-in
 * `shortcuts.open` already owns <kbd>Ctrl</kbd>+<kbd>/</kbd>, and two commands
 * cannot both default to one combination. It is claimed through the preference
 * layer instead (`open-settings.js`).
 */

/** Modifier names in the order the registry normalizes them. */
const MODIFIER_ORDER = ['control', 'alt', 'shift', 'meta']

/**
 * The declared defaults, exactly as the registry receives them.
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
 * The recorder stores modifiers literally, so this is an ordering and
 * validation step rather than a translation: a stored binding must compare equal
 * to the same combination described by the registry, and the registry sorts
 * modifiers in this order.
 *
 * @param binding - A recorded binding, or `null`.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns The normalized binding (`secondCode` preserved and both codes
 * sorted, `primary` expanded, modifiers ordered), or `null` for "unbound".
 * Unsupported and duplicate codes are left for `ctx.shortcuts.describeBinding`
 * to reject rather than being silently dropped here.
 */
export function normalizeBinding(binding, platform) {
  if (binding === null || binding === undefined) return null
  const codes = [binding.code, ...(binding.secondCode === undefined ? [] : [binding.secondCode])]
  codes.sort()
  const expanded = new Set(
    (Array.isArray(binding.modifiers) ? binding.modifiers : []).map((modifier) =>
      modifier === 'primary' ? (platform === 'macos' ? 'meta' : 'control') : modifier
    )
  )
  return {
    code: codes[0],
    ...(codes[1] === undefined ? {} : { secondCode: codes[1] }),
    modifiers: MODIFIER_ORDER.filter((modifier) => expanded.has(modifier))
  }
}

export { MODIFIER_ORDER }
