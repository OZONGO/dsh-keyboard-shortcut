/**
 * @module dsh-keyboard-shortcut/shell
 *
 * How this window is classified, and which combinations are legal in it.
 *
 * ## Why the plugin has to ask
 *
 * `@deepseek-ai/dsh-client-shortcuts` decides its runtime from one marker:
 * `document.documentElement.dataset.platform`. When that attribute exists the
 * service is a **Desktop** service — native menu, native keyboard bridge, and
 * `bindingIssue()` short-circuits to "everything is allowed". When it is absent
 * the service is a **Web** service: defaults are validated against the browser
 * allowlist, and every edit is re-validated against the same table.
 *
 * The DSH Desktop shell this plugin is installed in is an Electron window
 * composed over the Web build. It deliberately does **not** set
 * `html[data-platform]`, because that marker also tells the shortcut service to
 * require `window.dshDesktop.keyboard` — a native bridge this shell does not
 * provide — and the service constructor throws without it. The consequence is
 * that the registry classifies a real desktop application as `web:windows`:
 *
 * - the plugin's `desktop:*` defaults resolve to nothing, so every shortcut
 *   ships unbound; and
 * - recording <kbd>Ctrl</kbd>+<kbd>Q</kbd>, <kbd>Ctrl</kbd>+<kbd>1</kbd>,
 *   <kbd>Alt</kbd>+<kbd>A</kbd> or <kbd>Ctrl</kbd>+<kbd>L</kbd> is refused as
 *   `unsupported-browser` or `reserved`, because the registry believes a
 *   browser tab is going to swallow the key.
 *
 * Neither verdict is true here: there is no browser chrome above this document.
 * The plugin therefore reads the shell for itself — the same two inputs the
 * registry reads, plus the Electron markers — and takes over delivery for
 * exactly the combinations the registry refuses *only* because of that
 * misclassification.
 *
 * ## What "legal on desktop" means
 *
 * {@link desktopBindingIssue} transcribes the registry's `bindingIssue` for a
 * Desktop runtime. It exists so the plugin can prove that a refused combination
 * would have been accepted in a Desktop window. <kbd>Ctrl</kbd>+<kbd>Q</kbd>
 * passes that test (Desktop Windows and macOS short-circuit the reservation
 * table entirely); <kbd>Ctrl</kbd>+<kbd>C</kbd> does not, so copy is never
 * taken over even though the registry also refuses it.
 */

/** Named codes the registry reserves regardless of modifiers. */
const NAMED_RESERVED = [
  'Escape',
  'Tab',
  'Space',
  'Backspace',
  'Delete',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight'
]

/** Codes the registry reserves for the primary modifier alone. */
const PRIMARY_RESERVED = ['KeyC', 'KeyV', 'KeyX', 'KeyZ', 'KeyY', 'KeyQ', 'KeyH']

/**
 * Classify the current window the way the shortcut service does.
 *
 * The `runtime` and `platform` fields are a faithful transcription of
 * `detectEnvironment` in `@deepseek-ai/dsh-client-shortcuts`, so the plugin
 * resolves the same profile the registry does. `desktop` answers a different
 * question — "is this an application window?" — and is true for an Electron
 * shell even when the registry calls it Web.
 *
 * @param options - Document, navigator, and window overrides, for tests.
 * @returns The classification.
 */
export function readShell(options = {}) {
  const doc = 'document' in options ? options.document : globalThis.document
  const nav = 'navigator' in options ? options.navigator : globalThis.navigator
  const win = 'window' in options ? options.window : globalThis.window

  const marked = doc?.documentElement?.dataset?.platform
  const device = marked ?? nav?.platform ?? ''
  const platform = /darwin|mac|iphone|ipad/iu.test(device) ? 'macos' : /win/iu.test(device) ? 'windows' : 'linux'
  const runtime = marked === undefined ? 'web' : 'desktop'

  // The packaged DSH Desktop shell publishes `window.dshDesktop` from its
  // preload and adds no `data-platform` marker. A real browser has neither.
  const electron =
    win?.dshDesktop !== undefined ||
    win?.dshDesktopSetup !== undefined ||
    /electron/iu.test(nav?.userAgent ?? '')

  return {
    runtime,
    platform,
    profile: `${runtime}:${platform}`,
    desktop: runtime === 'desktop' || electron,
    /**
     * Whether the plugin must deliver its own shortcuts.
     *
     * Only when this is an application window that the registry classifies as a
     * browser. A genuine Desktop service already delivers them, and a genuine
     * browser would intercept them before the document saw them.
     */
    selfDelivery: runtime !== 'desktop' && (electron || runtime !== 'web')
  }
}

/**
 * The registry's reservation verdict for a Desktop window.
 *
 * A faithful transcription of `bindingIssue(binding, 'desktop', platform)`,
 * short-circuit included. It answers one question only: *would a genuine Desktop
 * service have accepted this combination?* That is what distinguishes "the
 * registry refused this because the window is misclassified" — the case worth
 * rescuing — from "the registry refused this because the combination is genuinely
 * reserved".
 *
 * It is deliberately **not** the test for whether this plugin may take a key
 * over. See {@link hijackIssue} for that, and for why the two differ.
 *
 * @param binding - A normalized binding (`{code, modifiers, secondCode?}`).
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns The rejection reason, or `null` when a Desktop window would accept it.
 */
export function desktopBindingIssue(binding, platform) {
  if (binding === undefined || binding === null) return null
  // Desktop Windows and macOS skip the table entirely — that is the whole
  // reason Ctrl+Q can be a default there and nowhere else.
  if (platform === 'windows' || platform === 'macos') return null
  return reservationIssue(binding, platform)
}

/**
 * Test whether a combination is one this window may take over.
 *
 * @param binding - A normalized binding.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns Whether a Desktop window would accept it.
 */
export function desktopLegal(binding, platform) {
  return desktopBindingIssue(binding, platform) === null
}

/**
 * The reservation table itself, applied on every platform.
 *
 * @param binding - A normalized binding.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns The rejection reason, or `null`.
 */
function reservationIssue(binding, platform) {
  if (binding.secondCode !== undefined) return 'unsupported-key'
  const modifiers = Array.isArray(binding.modifiers) ? binding.modifiers : []
  if (modifiers.length === 0 || modifiers.every((modifier) => modifier === 'shift')) {
    return 'modifier-required'
  }
  const primary = modifiers.includes(platform === 'macos' ? 'meta' : 'control')
  if (
    NAMED_RESERVED.includes(binding.code) ||
    (binding.code === 'Enter' && !modifiers.includes('alt')) ||
    (primary && PRIMARY_RESERVED.includes(binding.code)) ||
    (primary && binding.code === 'KeyA' && !modifiers.includes('shift')) ||
    (platform !== 'macos' &&
      (modifiers.includes('meta') || (modifiers.includes('alt') && ['F4', 'F2'].includes(binding.code)))) ||
    (platform === 'macos' && modifiers.includes('control') && modifiers.includes('meta')) ||
    (platform === 'macos' && modifiers.includes('alt') && !primary)
  ) {
    return 'reserved'
  }
  return null
}

/**
 * Codes the *browser* owns, whatever the registry thinks.
 *
 * These are the combinations Chromium implements inside a document — clipboard,
 * undo, select-all, history, window management — and a plugin reading raw DOM
 * events must never consume them. They are a strict subset of the registry's
 * `PRIMARY_RESERVED`: <kbd>Ctrl</kbd>+<kbd>Q</kbd> and <kbd>Ctrl</kbd>+
 * <kbd>H</kbd> are absent, because a browser does not implement either (both are
 * application or OS commands), and <kbd>Ctrl</kbd>+<kbd>Q</kbd> is this plugin's
 * own permission-cycle default.
 */
const BROWSER_OWNED = ['KeyC', 'KeyV', 'KeyX', 'KeyZ', 'KeyY']

/**
 * Keys that always belong to the focused control, whatever the modifiers.
 *
 * An <kbd>Enter</kbd> with <kbd>Ctrl</kbd> is how a composer submits, and a
 * <kbd>Tab</kbd> moves focus; consuming either from a global handler would break
 * ordinary use.
 */
const EDITOR_OWNED = ['Escape', 'Tab', 'Space', 'Backspace', 'Delete', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

/**
 * Whether this plugin may deliver a combination itself.
 *
 * This is a **different** test from {@link desktopBindingIssue}, not a stricter
 * copy of it, and the difference is the point of having two functions.
 *
 * The registry's reservation table answers "would the *application* accept this
 * binding?" — a question about DSH's own menus and its native keyboard bridge,
 * where the operating system has already decided what a key means. It
 * short-circuits to "yes" on Desktop Windows and macOS because a native menu can
 * carry anything.
 *
 * This plugin has no native bridge: it reads raw DOM events inside a document
 * where **Chromium** implements the clipboard, undo, and select-all. So the
 * question here is narrower — "is this combination still free for the page?" —
 * and the answer is a smaller allowlist, not a bigger one:
 *
 * - <kbd>Ctrl</kbd>+<kbd>C</kbd>/<kbd>V</kbd>/<kbd>X</kbd>/<kbd>Z</kbd>/<kbd>Y</kbd>
 *   belong to the browser, and taking them would break editing;
 * - a bare <kbd>Escape</kbd>, <kbd>Tab</kbd>, <kbd>Space</kbd>, the arrows, and
 *   the delete keys belong to the focused control;
 * - everything else the registry's table names is *not* browser-owned — for
 *   example <kbd>Ctrl</kbd>+<kbd>Q</kbd>, which no browser implements — and this
 *   plugin may carry it.
 *
 * A combination this function refuses is left alone even though the plugin could
 * technically intercept it.
 *
 * @param binding - A normalized binding.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns `null` when the plugin may take the combination, otherwise the reason.
 */
export function hijackIssue(binding, platform) {
  if (binding === undefined || binding === null) return 'modifier-required'
  if (binding.secondCode !== undefined) return 'unsupported-key'
  const modifiers = Array.isArray(binding.modifiers) ? binding.modifiers : []
  if (modifiers.length === 0 || modifiers.every((modifier) => modifier === 'shift')) {
    return 'modifier-required'
  }
  if (EDITOR_OWNED.includes(binding.code)) return 'reserved'
  const primary = modifiers.includes(platform === 'macos' ? 'meta' : 'control')
  if (primary && BROWSER_OWNED.includes(binding.code)) return 'reserved'
  // Select-all is browser-owned only in its plain form; Ctrl+Shift+A is not.
  if (primary && binding.code === 'KeyA' && !modifiers.includes('shift')) return 'reserved'
  return null
}

/**
 * Test whether the plugin may deliver a combination itself.
 *
 * @param binding - A normalized binding.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns Whether the plugin may take it.
 */
export function mayHijack(binding, platform) {
  return hijackIssue(binding, platform) === null
}

/**
 * Build the gesture key the registry uses to compare combinations.
 *
 * Modifiers are emitted in the registry's own order, so a binding normalized by
 * `describeBinding` and a live `KeyboardEvent` produce the same string.
 *
 * @param binding - A normalized binding, or a gesture shaped like one.
 * @returns The comparison key.
 */
export function bindingKey(binding) {
  const codes =
    binding.secondCode === undefined ? [binding.code] : [binding.code, binding.secondCode].sort()
  const modifiers = ['control', 'alt', 'shift', 'meta'].filter((modifier) => binding[modifier] === true)
  return [...modifiers, ...codes].join('+')
}

export { NAMED_RESERVED, PRIMARY_RESERVED }
