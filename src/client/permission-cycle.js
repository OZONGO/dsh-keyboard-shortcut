/**
 * @module dsh-keyboard-shortcut/permission-cycle
 *
 * Cycles the active session's permission mode.
 *
 * ## Why the mode list is read, never hardcoded
 *
 * DSH's permission modes are *preset keys* from the Host plugin's `presets`
 * configuration table, not a closed enum. The shipped bundles happen to define
 * `read-only`, `workspace-write`, and `danger-full-access`, which makes the set
 * look fixed, but the table is deployment data: a profile may rename, add, or
 * remove entries, and `dsh-permission-presets` additionally publishes a
 * reserved `auto` entry while an Auto-review integration is mounted. This
 * module therefore reads the live catalog on every activation and steps through
 * whatever it advertises.
 *
 * ## The three surfaces involved
 *
 * | Fact | Source |
 * |---|---|
 * | Available modes | `ctx.get('remote:permissionPresets').catalog()` |
 * | Whether that list changed | `ctx.get('remote').$on('permission-presets/catalog-changed')` |
 * | Whether the Host connection was replaced | `ctx.get('connection').generation.subscribe(…)` |
 * | Current mode of one session | the session's `permissions` projection |
 * | Applying a mode | `session.command('/permission <preset>')` |
 *
 * There is no client-side setter: `set()` exists only on the Host service, and
 * the shipped picker applies a mode by running the Host's slash command, which
 * is what this module does too.
 *
 * ## The risk gate
 *
 * DSH 0.4.0's permission picker requires explicit risk confirmation before
 * switching to `danger-full-access` or `auto`. A global keyboard shortcut must
 * not silently bypass that confirmation, so a cycle whose next option is one of
 * those presets stops on the current mode and reports the target instead of
 * running `/permission <preset>`. The presets remain in the catalog — they are
 * still reachable through `/permission` or the picker — and moving *away* from a
 * protected or unknown current value to a safe preset is allowed.
 *
 * ## Connection generations
 *
 * The Host's permission catalog belongs to one connection generation. DSH 0.4.0
 * clears and re-reads its own permission directory when `connection.generation`
 * changes, so this reader does the same: the cached options are dropped, the
 * previous failure is reset, and a fresh `load()` starts. The subscription is
 * optional because reduced compositions may not mount a connection service.
 */

/**
 * Fully qualified Cordis service name of the permission namespace.
 *
 * DSH 0.4.0 names this service with a colon (`remote:permissionPresets`) rather
 * than a dot. Only the 0.4.x line is supported, so there is no dotted fallback:
 * a missing colon service is reported as "not available in this deployment".
 */
const PERMISSION_SERVICE = 'remote:permissionPresets'

/** Forwarded event that invalidates the catalog. */
const CATALOG_CHANGED = 'permission-presets/catalog-changed'

/** Projection key carrying a session's current mode. */
const PERMISSION_PROJECTION = 'permissions'

/**
 * Reserved id used when a session's knobs match no available preset.
 *
 * It is a legitimate *current* value but never a valid switch target, so a
 * cycle that starts here advances to the first real option.
 */
const CUSTOM = 'custom'

/**
 * Presets whose selection requires the user's explicit risk confirmation in
 * DSH's permission picker. The cycle never switches to one of these silently.
 */
const RISKY_PERMISSIONS = new Set(['danger-full-access', 'auto'])

/**
 * A permission catalog entry.
 *
 * @typedef {object} PermissionOption
 * @property {string} value - Preset key, the value to switch to.
 * @property {string} name - Host-supplied display name.
 * @property {string} [description] - Optional Host-supplied description.
 */

/**
 * Read the current mode of a session.
 *
 * @param session - A `ClientSession` face, or `undefined`.
 * @returns The preset key, `custom`, or `undefined` when the capability is
 * absent for this session.
 */
export function readPermissionMode(session) {
  if (session === undefined) return undefined
  return session.projections.faceOf(PERMISSION_PROJECTION).getSnapshot()?.currentValue
}

/**
 * Whether a preset requires the picker's explicit risk confirmation.
 *
 * @param value - A permission preset key.
 * @returns `true` for `danger-full-access` and `auto`.
 */
export function isRiskyPermission(value) {
  return RISKY_PERMISSIONS.has(value)
}

/**
 * Create a reader that keeps the permission catalog current.
 *
 * The reader subscribes to the invalidation event *before* its first read. The
 * event is payload-free — it says "re-read", not what changed — so a
 * notification that lands during the initial fetch would otherwise be lost and
 * the reader would keep serving a stale list.
 *
 * A deployment without the Remote namespace yields a reader that always reports
 * "unavailable" instead of throwing: the permission command is optional, and a
 * plugin that needs it must not be able to fail its own activation over it.
 *
 * @param ctx - The client plugin context. `remote`, `remote:permissionPresets`,
 * and the optional `connection.generation` are read defensively through
 * `ctx.get`.
 * @returns A reader with `load()` (latest-wins, never throws), `get()` (cached
 * options or `undefined`), and `dispose()`.
 */
export function createPermissionCatalog(ctx) {
  let options
  let failure
  let epoch = 0
  let disposed = false

  /** Resolve the Remote namespace service, or `undefined`. */
  const namespace = () => {
    try {
      return ctx.get?.(PERMISSION_SERVICE)
    } catch {
      return undefined
    }
  }

  /** Latest-wins read. A superseded response is discarded. */
  const load = async () => {
    const remote = namespace()
    if (typeof remote?.catalog !== 'function') {
      failure = new Error('the permission catalog is not available in this deployment')
      return options
    }
    const mine = ++epoch
    try {
      const result = await remote.catalog()
      if (disposed || mine !== epoch) return options
      if (!result.ok) {
        failure = new Error(`${result.error.code}: ${result.error.message}`)
        return options
      }
      failure = undefined
      options = result.value.options.map((option) => ({ ...option }))
      return options
    } catch (error) {
      if (!disposed && mine === epoch) failure = error
      return options
    }
  }

  // Subscribe before the first read, so an invalidation that lands mid-fetch is
  // not lost. An absent Remote means there is nothing to keep current.
  let off
  try {
    off = ctx.get?.('remote')?.$on?.(CATALOG_CHANGED, () => {
      void load()
    })
  } catch {
    off = undefined
  }

  // A new Host connection generation invalidates the cached catalog. Drop it
  // and start a fresh read; an in-flight read from the old generation is fenced
  // by the epoch bump inside `load()`.
  let offGeneration
  try {
    const generation = ctx.get?.('connection')?.generation
    if (typeof generation?.subscribe === 'function') {
      offGeneration = generation.subscribe(() => {
        if (disposed) return
        options = undefined
        failure = undefined
        epoch += 1
        void load()
      })
    }
  } catch {
    offGeneration = undefined
  }
  void load()

  return {
    load,
    get: () => options,
    failure: () => failure,
    dispose: () => {
      disposed = true
      if (typeof off === 'function') off()
      if (typeof offGeneration === 'function') offGeneration()
    }
  }
}

/**
 * Advance a session to the next available permission mode.
 *
 * The cycle wraps. A session sitting on an unlisted value — `custom`, or a
 * preset that the Host has since removed — advances to the first option rather
 * than stalling. If that next option requires risk confirmation
 * (`danger-full-access` or `auto`), the current mode is left untouched, no
 * command is run, and the result reports `{ status: 'risky', option }` so the
 * caller can tell the user to confirm through the picker or `/permission`.
 *
 * @param ctx - The client plugin context.
 * @param catalog - A reader from {@link createPermissionCatalog}.
 * @param session - The `ClientSession` to switch.
 * @returns `{ status: 'applied', option }` after a successful switch, or
 * `{ status: 'risky', option }` when the next option is protected.
 * @throws When no mode list is available, the list is empty, or the Host
 * rejects the switch.
 */
export async function cyclePermissionMode(ctx, catalog, session) {
  const options = catalog.get() ?? (await catalog.load())
  if (options === undefined) {
    throw catalog.failure() ?? new Error('the permission catalog has no complete value')
  }
  if (options.length === 0) throw new Error('no permission modes are available')

  const current = readPermissionMode(session)
  const at = options.findIndex((option) => option.value === current)
  const next = options[(at + 1) % options.length]
  if (next === undefined) throw new Error('the permission catalog advertised no usable option')

  if (isRiskyPermission(next.value)) return { status: 'risky', option: next }

  // The Host command is the only client-side write path. Note that `command()`
  // reports whether the command *matched*, not whether the preset was valid, so
  // the target is validated against the catalog above instead of relying on the
  // result.
  const result = await session.command(`/permission ${next.value}`)
  if (!result.ok) {
    throw new Error(`permission switch failed: ${result.error.code}: ${result.error.message}`)
  }
  if (!result.value.matched) throw new Error('the Host offers no /permission command')
  return { status: 'applied', option: next }
}

/**
 * Find the display name for a preset key.
 *
 * @param catalog - A reader from {@link createPermissionCatalog}.
 * @param value - The preset key.
 * @returns The Host-supplied name, or the key itself as a fallback.
 */
export function permissionLabel(catalog, value) {
  return catalog.get()?.find((option) => option.value === value)?.name ?? value
}

export { CUSTOM as PERMISSION_CUSTOM, PERMISSION_PROJECTION }
