/**
 * @module dsh-keyboard-shortcut/icons
 *
 * The keyboard glyph for this plugin's Settings navigation row.
 *
 * ## Where it is rendered
 *
 * Through the `settings.section.icon` slot, which the Settings shell declares
 * (`inline: true`, list, root scope) and renders inside the row's own icon
 * container. The shell passes `{ size, active }`, calls the component with the
 * standard slot props, and falls back to its built-in gear for any section id it
 * does not know — so a section that registers here keeps the gear off its row.
 *
 * ## Matching the product icon set
 *
 * DSH's icons are hand-authored outline artwork, not a third-party icon font:
 * every one of them is a 16x16 `viewBox` with `fill="none"`, `stroke`
 * `currentColor`, round joins, and a 1.3 stroke width for the "Medium" weight
 * (`ICON_MEDIUM_STROKE` in `@deepseek-ai/dsh-client-ui-primitives`). This glyph
 * copies those conventions exactly — same box, same stroke, same caps — so it
 * sits beside the shipped gear, user, data, agent-preset and archive glyphs
 * without reading as foreign.
 *
 * ## Geometry
 *
 * The body is a 13 x 7 rounded rectangle inset one pixel from the 16px box, so
 * it optically matches the weight of the shipped rounded-rectangle icons. Keys
 * are one-unit ticks on a 2.8-unit pitch in two rows, with a wider space bar on
 * the third row, which stays legible at the 16px render size the settings
 * navigation uses.
 */

import { createElement as h } from 'react'

/** Stroke width matching DSH's "Medium" icon weight. */
export const ICON_MEDIUM_STROKE = 1.3

/** Key ticks of the upper row, as horizontal one-unit strokes. */
const UPPER_KEYS = ['M4.15 6.65h.01', 'M6.95 6.65h.01', 'M9.75 6.65h.01', 'M11.85 6.65h.01']

/** Key ticks of the lower row. */
const LOWER_KEYS = ['M4.15 8.35h.01', 'M6.95 8.35h.01', 'M9.75 8.35h.01']

/**
 * The keyboard glyph.
 *
 * @param props - Slot props; `size` is the rendered edge length in CSS pixels.
 * @returns The SVG element.
 */
export function KeyboardIcon(props) {
  const size = typeof props?.size === 'number' ? props.size : 16
  return h(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 16 16',
      fill: 'none',
      strokeWidth: ICON_MEDIUM_STROKE,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
      focusable: false
    },
    // Body: 13 x 7 rounded rectangle, 1px inset from the 16px box.
    h('rect', { x: 1.65, y: 4.5, width: 12.7, height: 7, rx: 1.5, stroke: 'currentColor' }),
    ...UPPER_KEYS.map((d, index) => h('path', { key: `upper-${index}`, d, stroke: 'currentColor' })),
    ...LOWER_KEYS.map((d, index) => h('path', { key: `lower-${index}`, d, stroke: 'currentColor' })),
    // Space bar: the widest key, centred.
    h('path', { d: 'M4.65 10.05h6.7', stroke: 'currentColor' })
  )
}
