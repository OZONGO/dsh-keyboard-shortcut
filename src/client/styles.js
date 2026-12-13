/**
 * @module dsh-keyboard-shortcut/styles
 *
 * Stylesheet elements owned by this plugin.
 *
 * ## Why the plugin injects its own `<style>`
 *
 * DSH's client build compiles CSS Modules into the bundle and hands the text to
 * the renderer, which installs one element per stylesheet (`data-plugin`,
 * `data-path`) and removes it with the module. This package has no build step
 * that produces CSS — it is plain JavaScript bundled by esbuild — so its rules
 * live in template strings and are installed here instead.
 *
 * ## Why the element is removed again
 *
 * Since DSH 0.2.2 the module renderer only removes the stylesheets it installed
 * itself; an element a plugin appended is invisible to it. An earlier revision
 * injected once and never removed, which leaked the rules after the plugin was
 * disabled and — worse — kept the *old* text after a live module replacement,
 * because the dedupe saw an element that already existed. Retaining the element
 * for exactly the lifetime of the components that need it fixes both: a remount
 * re-injects the current text, and disabling the plugin takes its CSS with it.
 *
 * ## Failure behaviour
 *
 * A document that refuses the append (a locked-down context) leaves the feature
 * unstyled rather than throwing: `appendChild` failures are swallowed by the
 * caller's React effect boundary, and a missing `<head>` is checked here.
 */

/**
 * Elements currently installed, keyed by stylesheet identity.
 *
 * @type {Map<string, {doc: Document, element: HTMLStyleElement, refs: number}>}
 */
const installed = new Map()

/**
 * Release one reference, removing the element when the last one goes.
 *
 * @param id - Stylesheet identity.
 * @returns Nothing.
 */
function release(id) {
  const record = installed.get(id)
  if (record === undefined) return
  record.refs -= 1
  if (record.refs > 0) return
  installed.delete(id)
  try {
    record.element.remove()
  } catch {
    // A detached document is already gone; nothing to clean up.
  }
}

/**
 * Install one stylesheet and return the disposer that releases it.
 *
 * The first caller for an `id` in a document creates the element; every caller
 * while it is installed adds a reference. The element is removed when the last
 * reference is released, so a component remount always re-installs the current
 * text.
 *
 * @param doc - Owning document.
 * @param id - Stylesheet identity, unique within this plugin.
 * @param text - CSS text.
 * @param path - Source path recorded as `data-path`, following the convention
 * DSH's renderer uses for its own stylesheets.
 * @returns A disposer; calling it more than once has no further effect.
 */
export function retainStylesheet(doc, id, text, path) {
  if (doc?.head === undefined || doc?.head === null) return () => {}

  const existing = installed.get(id)
  if (existing !== undefined && existing.doc === doc && existing.element.isConnected) {
    existing.refs += 1
  } else {
    const element = doc.createElement('style')
    element.dataset.plugin = 'dsh-keyboard-shortcut'
    element.dataset.path = path
    element.textContent = text
    doc.head.appendChild(element)
    installed.set(id, { doc, element, refs: 1 })
  }

  let released = false
  return () => {
    if (released) return
    released = true
    release(id)
  }
}
