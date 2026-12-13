/**
 * @module dsh-keyboard-shortcut/platform
 *
 * The device profile this plugin resolves bindings against.
 *
 * `@deepseek-ai/dsh-client-shortcuts` derives one of `windows`, `macos`, or
 * `linux` from `navigator.platform`, and presents the same binding differently
 * on each: macOS spells modifiers as symbols, Windows interleaves literal plus
 * signs, Linux spells them out. That profile is the only thing this plugin needs
 * from the window, because the registry owns every other question about it —
 * whether the service is a Desktop service, which defaults resolve, and what may
 * be stored.
 *
 * ## What this module deliberately does not read
 *
 * `document.documentElement.dataset.platform` marks a Desktop document, and DSH
 * Desktop sets it from its preload. Reading it here would duplicate the
 * registry's own classification; the plugin instead trusts `ctx.shortcuts` to
 * have classified the window, which is the only source that also knows whether a
 * native keyboard bridge is present. `docs/design.md` records why an earlier
 * revision needed to classify the window itself, and why that is no longer true.
 *
 * ## Failure behaviour
 *
 * An unreadable `navigator` resolves `linux`, exactly as the registry resolves a
 * device string it cannot classify. That is a presentation choice only: nothing
 * is stored differently, because recorded modifiers are stored literally.
 */

/**
 * Resolve the device profile the shortcut registry uses.
 *
 * @param options - `navigator` override, for tests.
 * @returns `windows`, `macos`, or `linux`.
 */
export function readPlatform(options = {}) {
  const nav = 'navigator' in options ? options.navigator : globalThis.navigator
  let device = ''
  try {
    device = typeof nav?.platform === 'string' ? nav.platform : ''
  } catch {
    // A locked-down context can throw on property access itself.
    device = ''
  }
  if (/darwin|mac|iphone|ipad/iu.test(device)) return 'macos'
  if (/win/iu.test(device)) return 'windows'
  return 'linux'
}
