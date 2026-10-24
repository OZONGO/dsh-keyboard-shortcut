/**
 * @module dsh-keyboard-shortcut/client
 *
 * Browser half of `dsh-keyboard-shortcut`.
 *
 * This module is the plugin's composition root: it owns the preference store,
 * the shell classification, the notice surface, and every registration the
 * plugin contributes. The behaviour itself lives in the sibling modules, each
 * of which documents the DSH interface it depends on and what it does when that
 * interface is absent.
 *
 * ## What it contributes
 *
 * | Contribution | Seat |
 * |---|---|
 * | Keyboard Shortcuts page | `settings.section` |
 * | Keyboard glyph on its navigation row | DOM patch, see `nav-icon.js` |
 * | Transient action feedback | `shell.overlay` |
 * | Five application commands | `ctx.shortcuts.register` |
 * | Self-delivery of refused combinations | `observeFixedInput`, see `deliver.js` |
 * | Previous/next input | `observeFixedInput` only — see `NAV_KEYS` |
 * | Composer Enter remap | capture-phase `keydown`, see `composer-keys.js` |
 *
 * ## Two delivery paths, one action table
 *
 * A DSH Desktop window built over the Web client is classified as `web:<os>`
 * by the shortcut registry, so its `desktop:*` defaults never resolve and the
 * combinations they name cannot even be stored — `shell.js` and `bindings.js`
 * carry the full explanation. The plugin therefore keeps one action per command
 * and two ways to reach it: the registry's own dispatch when it holds a
 * binding, and raw-input delivery when it cannot. Both call the same function,
 * so the two paths cannot diverge, and a command is self-delivered only while
 * the registry holds no binding for it, so one press never runs an action twice.
 *
 * ## Dependency policy
 *
 * The Cordis `inject` list is kept to the three services this plugin cannot work
 * without. Everything else — sessions, the model directory, the permission
 * Remote, the right sidebar — is reached through `ctx.get` at the moment it is
 * needed, and each command reports "unavailable" when its dependency is absent.
 * That keeps the plugin loading in reduced compositions (a deployment with no
 * model selector, no permission presets, or no turn navigator) instead of
 * leaving a pending fiber that never resolves.
 *
 * Command registration is individually guarded: a binding conflict with another
 * plugin logs a warning and skips that one command rather than failing the whole
 * plugin, because a conflicting default is a deployment fact, not a bug in this
 * package.
 *
 * ## Failure policy
 *
 * Nothing here throws into the keyboard dispatcher. An action that cannot run
 * shows a notice or stays silent; a page that cannot render still mounts.
 */

import { NS, en, zh } from './locales.js'
import { installNavIcon } from './nav-icon.js'
import { keyboardIconSvg } from './icons.js'
import { createPrefs } from './prefs.js'
import { createNotices, createNoticeOverlay } from './notices.js'
import { installComposerKeys } from './composer-keys.js'
import { createPermissionCatalog, cyclePermissionMode, permissionLabel } from './permission-cycle.js'
import { stepEffort } from './effort-step.js'
import { navigateInput } from './prompt-nav.js'
import { openStatusPage } from './status-page.js'
import { toggleTodoList } from './todo-toggle.js'
import { createSettingsPage } from './settings-page.js'
import { sectionIndex } from './slots.js'
import { openShortcutSection, reconcileShortcutKey, OPEN_COMMAND_ID, SECTION_ID } from './open-settings.js'
import { readShell, hijackIssue } from './shell.js'
import {
  DEFAULT_BINDINGS,
  DEFAULTED_COMMANDS,
  fallbackBinding,
  hasOverride,
  normalizeBinding,
  presentKeys
} from './bindings.js'
import { buildDeliveryTable, installDelivery } from './deliver.js'

/** Cordis services this plugin requires before it can mount. */
export const inject = ['slots', 'locale', 'shortcuts']

/** Where the page sits among the shipped Settings sections. */
const SECTION_ORDER = 5

/** Command ids this plugin owns and therefore offers for rebinding. */
const OWNED_COMMANDS = [OPEN_COMMAND_ID, ...DEFAULTED_COMMANDS]

/** Regions every command here runs in. */
const REGIONS = ['page', 'editable']

/** Attempts allowed for the startup Ctrl+/ reconciliation. */
const RECONCILE_ATTEMPTS = 20

/** Delay between startup reconciliation attempts, in milliseconds. */
const RECONCILE_DELAY_MS = 250

/**
 * Page keys for prompt navigation.
 *
 * These are deliberately *not* registered as fixed actions. The shortcut
 * registry validates every declared code against a closed whitelist — the
 * patterned `Key*`, `Digit*`, and `F1`–`F24`, plus a fixed set of named keys
 * that does **not** include `PageUp` or `PageDown`. `registerFixed` normalizes
 * each binding up front and throws `Unsupported shortcut code: PageUp`, so a
 * registration here can never succeed.
 *
 * Navigation therefore rides on `observeFixedInput` alone, which is an
 * independent listener set: the keyboard layer forwards every keydown to it
 * whether or not a matching command was ever registered. The keys still work;
 * they simply have no catalog row, which is why the settings page lists them
 * from this table instead of from the shortcut catalog.
 */
const NAV_KEYS = [
  { id: 'nav.keyboard-shortcut.previous', code: 'PageUp', cap: 'PgUp', labelKey: 'command.previousInput' },
  { id: 'nav.keyboard-shortcut.next', code: 'PageDown', cap: 'PgDn', labelKey: 'command.nextInput' }
]

/**
 * Resolve the session whose composer the user is working in.
 *
 * The main-view binding is authoritative: `ctx.uiSession.adapter.current`
 * publishes the session the shell is showing, which is the one a global key
 * should act on. When that source is absent the first retained binding is used
 * so the shortcuts still work in a single-session composition.
 *
 * @param ctx - The client plugin context.
 * @returns A session id, or `undefined`.
 */
function activeSessionId(ctx) {
  const current = ctx.get('uiSession')?.adapter?.current?.getSnapshot?.()
  if (typeof current?.key === 'string') return current.key

  const sessions = ctx.get('sessions')
  const list = sessions?.list?.getSnapshot?.()
  const ids = list?.byId === undefined ? [] : Object.keys(list.byId)
  return ids[0]
}

/**
 * Resolve a session's live client face.
 *
 * @param ctx - The client plugin context.
 * @param sessionId - The session id.
 * @returns The `ClientSession`, or `undefined`.
 */
function sessionFace(ctx, sessionId) {
  if (sessionId === undefined) return undefined
  return ctx.get('sessions')?.binding?.(sessionId)?.session
}

/**
 * Mount the browser half.
 *
 * @param ctx - The client plugin context.
 * @returns Nothing.
 */
export function apply(ctx) {
  const doc = typeof document === 'undefined' ? undefined : document

  // ── Copy ──────────────────────────────────────────────────────────────────
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'keyboard-shortcut: dictionaries')
  const t = ctx.locale.bind(NS)
  const sectionLabel = () => t('nav.title')

  /**
   * Report a recoverable problem.
   *
   * Prefers the Cordis logger, which routes into the Host's log with the plugin
   * attributed; falls back to the console for a context that carries none.
   *
   * @param message - What happened.
   * @param error - Optional cause.
   * @returns Nothing.
   */
  const warn = (message, error) => {
    if (typeof ctx.logger?.warn === 'function') ctx.logger.warn(message, error)
    else console.warn(`[dsh-keyboard-shortcut] ${message}`, error)
  }

  // ── Shell classification ──────────────────────────────────────────────────
  const shell = readShell({ document: doc })

  // ── Preferences ───────────────────────────────────────────────────────────
  const prefs = createPrefs(safeStorage())
  if (typeof window !== 'undefined') {
    const onStorage = (event) => {
      prefs.adopt(event)
    }
    window.addEventListener('storage', onStorage)
    ctx.effect(
      () => () => {
        window.removeEventListener('storage', onStorage)
      },
      'keyboard-shortcut: cross-tab preferences'
    )
  }

  // ── Notices ───────────────────────────────────────────────────────────────
  const notices = createNotices()
  ctx.effect(() => () => {
    notices.dispose()
  }, 'keyboard-shortcut: notices')
  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register(
      { name: 'shell.overlay', id: 'keyboard-shortcut-notices', order: 100 },
      createNoticeOverlay(notices)
    )
  )

  // ── Permission catalog ────────────────────────────────────────────────────
  const permissionCatalog = createPermissionCatalog(ctx)
  ctx.effect(() => () => {
    permissionCatalog.dispose()
  }, 'keyboard-shortcut: permission catalog')

  /**
   * Report an action failure without throwing into the dispatcher.
   *
   * @param error - The thrown value.
   * @param fallbackKey - Locale key used when the error has no useful message.
   * @returns Nothing.
   */
  const report = (error, fallbackKey) => {
    if (fallbackKey !== undefined && error?.code === 'effort-at-top') {
      notices.show(t('toast.effortAtTop'))
      return
    }
    if (fallbackKey !== undefined && error?.code === 'effort-at-bottom') {
      notices.show(t('toast.effortAtBottom'))
      return
    }
    console.error('[dsh-keyboard-shortcut]', error)
    if (fallbackKey !== undefined) notices.show(t(fallbackKey))
  }

  const currentSessionId = () => activeSessionId(ctx)

  // ── Actions ───────────────────────────────────────────────────────────────
  /**
   * One action per command, shared by both delivery paths.
   *
   * `available()` answers whether the command can run right now and returns the
   * locale key to show when it cannot; `run()` performs it. The registry's
   * `resolve` turns the first into a `blocked` resolution, and self-delivery
   * turns it into a notice — the same judgement, expressed the way each path
   * needs.
   *
   * @type {Map<string, {available: () => string|undefined, run: () => void}>}
   */
  const actions = new Map()

  actions.set('keyboard-shortcut.cycle-permission', {
    available: () => (sessionFace(ctx, currentSessionId()) === undefined ? 'toast.noSession' : undefined),
    run: () => {
      const session = sessionFace(ctx, currentSessionId())
      if (session === undefined) return
      void cyclePermissionMode(ctx, permissionCatalog, session).then(
        (mode) => {
          notices.show(t('toast.permission', { name: permissionLabel(permissionCatalog, mode.value) }))
        },
        (error) => {
          report(error, 'toast.permissionUnavailable')
        }
      )
    }
  })

  /**
   * Build the reasoning-effort action.
   *
   * @param delta - `+1` for more effort, `-1` for less.
   * @param toastKey - Locale key for the success notice.
   * @returns The action.
   */
  const effortAction = (delta, toastKey) => ({
    available: () => {
      const sessionId = currentSessionId()
      const sessions = ctx.get('sessions')
      if (sessionId === undefined || sessions?.binding?.(sessionId) === undefined) return 'toast.noSession'
      // Addressed subagent sessions cannot change their own model; their
      // selection belongs to the parent.
      if (sessions.subagentAddress?.(sessionId) !== undefined) return 'toast.effortUnavailable'
      if (ctx.get('modelDirectories') === undefined) return 'toast.effortUnavailable'
      return undefined
    },
    run: () => {
      const sessionId = currentSessionId()
      if (sessionId === undefined) return
      void stepEffort(ctx, sessionId, delta).then(
        (name) => {
          notices.show(t(toastKey, { name }))
        },
        (error) => {
          report(error, 'toast.effortUnavailable')
        }
      )
    }
  })

  actions.set('keyboard-shortcut.effort-down', effortAction(-1, 'toast.effortDown'))
  actions.set('keyboard-shortcut.effort-up', effortAction(1, 'toast.effortUp'))

  actions.set('keyboard-shortcut.status-page', {
    // `sidebarRight` is a reflect-provided service, not an injected one: it is
    // read with `ctx.get` at the moment the key is pressed, so the plugin still
    // loads in a composition whose sidebar was never mounted.
    available: () => (ctx.get('sidebarRight') === undefined ? 'toast.sidebarUnavailable' : undefined),
    run: () => {
      const sidebar = ctx.get('sidebarRight')
      if (sidebar === undefined) return
      try {
        const outcome = openStatusPage(sidebar)
        if (outcome === 'no-sidebar') notices.show(t('toast.sidebarUnavailable'))
        else if (outcome === 'no-session') notices.show(t('toast.noSession'))
      } catch (error) {
        report(error, 'toast.sidebarUnavailable')
      }
    }
  })

  actions.set('keyboard-shortcut.toggle-todos', {
    // The panel only exists while the session has a task list, and the list is
    // drawn in the composer region, so a blocked resolution here would be a
    // lie: the key is accepted and the run reports whether there was a list.
    available: () => (doc === undefined ? 'toast.todoUnavailable' : undefined),
    run: () => {
      if (doc === undefined) return
      try {
        if (toggleTodoList(doc) === 'unavailable') notices.show(t('toast.todoUnavailable'))
      } catch (error) {
        report(error, 'toast.todoUnavailable')
      }
    }
  })

  actions.set(OPEN_COMMAND_ID, {
    available: () => undefined,
    run: () => {
      void openShortcutSection(ctx, sectionLabel).catch((error) => {
        warn('could not open the shortcut settings', error)
      })
    }
  })

  /**
   * Run one action from a path that has no resolution to return.
   *
   * @param id - Command id.
   * @returns Nothing.
   */
  const runAction = (id) => {
    const action = actions.get(id)
    if (action === undefined) return
    const blocked = action.available()
    if (blocked !== undefined) {
      notices.show(t(blocked))
      return
    }
    try {
      action.run()
    } catch (error) {
      report(error)
    }
  }

  // ── Commands ──────────────────────────────────────────────────────────────
  /**
   * Register one command, tolerating a conflict with another plugin.
   *
   * A conflicting default is a deployment fact, not a bug in this package: it
   * means another mounted plugin already claims that combination. Skipping the
   * one command keeps every other contribution available.
   *
   * @param command - The command definition.
   * @returns Nothing.
   */
  const register = (command) => {
    try {
      ctx.effect(() => ctx.shortcuts.register(command), `keyboard-shortcut: ${command.id}`)
    } catch (error) {
      warn(`command "${command.id}" was not registered`, error)
    }
  }

  /**
   * Build a command definition around one action.
   *
   * @param id - Command id.
   * @param labelKey - Locale key for the command label.
   * @param aliases - Search aliases for the shortcut reference.
   * @returns The definition, ready for `ctx.shortcuts.register`.
   */
  const command = (id, labelKey, aliases) => ({
    id,
    label: () => t(labelKey),
    aliases,
    defaults: DEFAULT_BINDINGS[id] ?? {},
    regions: REGIONS,
    modals: [],
    resolve: () => {
      const action = actions.get(id)
      if (action === undefined) return { status: 'blocked', reason: t('toast.noSession') }
      const blocked = action.available()
      if (blocked !== undefined) return { status: 'blocked', reason: t(blocked) }
      return {
        status: 'handled',
        run: () => {
          runAction(id)
        }
      }
    }
  })

  register(command(OPEN_COMMAND_ID, 'command.openSettings', ['keyboard shortcuts', 'keybindings', 'hotkeys']))
  register(
    command('keyboard-shortcut.cycle-permission', 'command.cyclePermission', ['permission', 'sandbox', 'approval'])
  )
  register(command('keyboard-shortcut.effort-down', 'command.effortDown', ['reasoning effort', 'thinking level']))
  register(command('keyboard-shortcut.effort-up', 'command.effortUp', ['reasoning effort', 'thinking level']))
  register(command('keyboard-shortcut.status-page', 'command.statusPage', ['status', 'deepseek status', 'service status']))
  register(command('keyboard-shortcut.toggle-todos', 'command.toggleTodos', ['todo', 'task list', 'checklist']))

  // ── Catalog readers ───────────────────────────────────────────────────────
  /**
   * Read the shortcut catalog as a map by command id.
   *
   * @returns The map; empty when the service is not ready.
   */
  const catalogById = () => {
    const rows = ctx.shortcuts?.catalog?.getSnapshot?.()
    return Array.isArray(rows) ? new Map(rows.map((row) => [row.id, row])) : new Map()
  }

  /**
   * Ask the registry to describe a candidate combination.
   *
   * The registry throws for a code outside its whitelist rather than returning
   * an issue, so a hostile candidate is reported as `unsupported-key` instead of
   * escaping into the recorder.
   *
   * @param binding - A normalized binding.
   * @returns `{issue, conflicts}`; `issue` is `undefined` when the registry would
   * accept the combination.
   */
  const describe = (binding) => {
    try {
      const described = ctx.shortcuts.describeBinding(binding)
      return { issue: described?.issue ?? null, conflicts: described?.conflicts ?? [] }
    } catch {
      return { issue: 'unsupported-key', conflicts: [] }
    }
  }

  /**
   * Test whether a combination is free.
   *
   * @param id - The command asking; its own row never conflicts with itself.
   * @param binding - A normalized binding.
   * @returns Whether no other command holds the combination.
   */
  const isFree = (id, binding) => describe(binding).conflicts.filter((value) => value !== id).length === 0

  /**
   * Clear a command's registry override.
   *
   * Used before handing a command to self-delivery, so the two paths can never
   * hold the same action at once.
   *
   * @param id - Command id.
   * @returns Nothing.
   */
  const clearRegistryBinding = async (id) => {
    const row = catalogById().get(id)
    if (row?.modified !== true) return
    const snapshot = ctx.shortcuts.config.getSnapshot()
    if (snapshot.status !== 'ready') return
    try {
      await ctx.shortcuts.edit({ type: 'reset', id }, snapshot.revision)
    } catch (error) {
      warn(`could not clear the registry binding for "${id}"`, error)
    }
  }

  // ── Self-delivery ─────────────────────────────────────────────────────────
  /**
   * Build the delivery table from the current catalog and preferences.
   *
   * A command is delivered here only when the registry holds no binding for it,
   * the combination is legal in a desktop window, and no other command claims
   * it. Anything else is the registry's business.
   *
   * @returns The table.
   */
  const computeDeliveryTable = () => {
    if (shell.selfDelivery !== true) return new Map()
    const rows = catalogById()
    const bindings = prefs.getSnapshot().bindings
    const entries = []
    for (const id of DEFAULTED_COMMANDS) {
      if (rows.get(id)?.binding !== null && rows.get(id)?.binding !== undefined) continue
      const binding = fallbackBinding(id, bindings, shell.platform)
      if (binding === null) continue
      // `hijackIssue` is the plugin's own gate, and it is stricter than the
      // registry's Desktop verdict on purpose: a combination the browser needs
      // (Ctrl+C, Ctrl+V, …) is left to the browser even though a Desktop service
      // would have accepted it. See its doc.
      if (hijackIssue(binding, shell.platform) !== null) continue
      if (!isFree(id, binding)) continue
      entries.push({ id, binding, regions: REGIONS, modals: [] })
    }
    return buildDeliveryTable(entries)
  }

  /**
   * The delivery table, rebuilt only when its inputs change.
   *
   * The listener runs on every keydown, so recomputing there would mean five
   * `describeBinding` calls per keystroke — each of which walks the whole
   * catalog. The cache is keyed on the two observables that feed the table, and
   * both publish a fresh object on change, so identity is enough.
   *
   * @type {{catalog: unknown, bindings: unknown, table: Map}|undefined}
   */
  let deliveryCache

  /**
   * Read the delivery table, recomputing it when the catalog or preferences moved.
   *
   * @returns The table.
   */
  const deliveryTable = () => {
    if (shell.selfDelivery !== true) return new Map()
    const catalog = ctx.shortcuts?.catalog?.getSnapshot?.()
    const bindings = prefs.getSnapshot().bindings
    if (deliveryCache !== undefined && deliveryCache.catalog === catalog && deliveryCache.bindings === bindings) {
      return deliveryCache.table
    }
    const table = computeDeliveryTable()
    deliveryCache = { catalog, bindings, table }
    return table
  }

  ctx.effect(
    () =>
      installDelivery(
        ctx.shortcuts,
        deliveryTable,
        (id) => {
          runAction(id)
        }
      ),
    'keyboard-shortcut: self-delivered shortcuts'
  )

  // ── Prompt navigation ─────────────────────────────────────────────────────
  // Page Up and Page Down carry no modifier and cannot be published as fixed
  // actions (see NAV_KEYS), so there is nothing to register: the keys are read
  // straight off the raw input stream. `observeFixedInput` delivers every
  // keydown regardless of registration, which is what makes this work.
  ctx.effect(
    () =>
      ctx.shortcuts.observeFixedInput((input) => {
        if (input.type !== 'keydown') return
        const { gesture, context } = input
        if (gesture.composing || gesture.defaultPrevented) return
        if (gesture.alt || gesture.control || gesture.meta || gesture.shift) return
        if (gesture.code !== 'PageUp' && gesture.code !== 'PageDown') return
        // A modal owns the keyboard, and a terminal owns Page Up/Down for its own
        // scrollback.
        if (context.modal !== null) return
        if (context.region === 'terminal') return
        if (doc === undefined) return

        input.consume()
        const delta = gesture.code === 'PageUp' ? -1 : 1
        void navigateInput(doc, delta).then(
          (outcome) => {
            if (outcome === 'edge') {
              notices.show(t('toast.navAtEdge', { direction: t(delta < 0 ? 'toast.previous' : 'toast.next') }))
            } else if (outcome === 'unavailable') {
              notices.show(t('toast.navUnavailable'))
            }
          },
          (error) => {
            report(error, 'toast.navUnavailable')
          }
        )
      }),
    'keyboard-shortcut: prompt navigation'
  )

  // ── Composer keys ─────────────────────────────────────────────────────────
  if (doc !== undefined) {
    ctx.effect(
      () => installComposerKeys(doc, () => prefs.getSnapshot().optimizeComposerKeys === true),
      'keyboard-shortcut: composer keys'
    )
  }

  // ── Settings page ─────────────────────────────────────────────────────────
  const service = createService({
    ctx,
    prefs,
    shell,
    t,
    warn,
    catalogById,
    describe,
    clearRegistryBinding
  })

  ctx.slots.inject('settings.section', () =>
    ctx.slots.register(
      {
        name: 'settings.section',
        id: SECTION_ID,
        order: SECTION_ORDER,
        label: sectionLabel,
        locale: NS
      },
      createSettingsPage(service)
    )
  )

  // ── Navigation glyph ──────────────────────────────────────────────────────
  if (doc !== undefined) {
    ctx.effect(
      () =>
        installNavIcon(
          { id: SECTION_ID, label: sectionLabel, renderSvg: () => keyboardIconSvg() },
          () => sectionIndex(ctx, 'settings.section', SECTION_ID)
        ),
      'keyboard-shortcut: settings navigation icon'
    )
  }

  // ── Ctrl+/ ────────────────────────────────────────────────────────────────
  let wanted = prefs.getSnapshot().takeOverShortcutKey === true
  ctx.effect(
    () =>
      prefs.subscribe(() => {
        const next = prefs.getSnapshot().takeOverShortcutKey === true
        if (next === wanted) return
        wanted = next
        void reconcileShortcutKey(ctx, next)
      }),
    'keyboard-shortcut: shortcut ownership'
  )

  /**
   * Retry the startup reconciliation until both commands are in the catalog.
   *
   * The built-in `shortcuts.open` is registered by another plugin, and the
   * catalog only populates once the shortcut service has read its
   * configuration, so neither may exist at the moment this plugin mounts.
   *
   * @param attempt - Attempts already spent.
   * @returns Nothing.
   */
  const reconcileWhenReady = (attempt) => {
    void reconcileShortcutKey(ctx, wanted).then((outcome) => {
      if (outcome === 'done' || outcome === 'skipped') return
      if (attempt >= RECONCILE_ATTEMPTS) {
        if (outcome !== 'not-registered') {
          warn(`Ctrl+/ was left with its built-in binding (${outcome})`)
        }
        return
      }
      setTimeout(() => {
        reconcileWhenReady(attempt + 1)
      }, RECONCILE_DELAY_MS)
    })
  }
  if (wanted) reconcileWhenReady(0)
}

/**
 * Decide where a recorded combination should be stored.
 *
 * Extracted from the save path because it is the plugin's central judgement and
 * the source of both reported defects: the wrong answer here is what made
 * recording a shortcut report "the application did not accept the change".
 *
 * @param options - The candidate and the facts the decision needs.
 * @param options.binding - A normalized binding.
 * @param options.platform - `windows`, `macos`, or `linux`.
 * @param options.selfDelivery - Whether this window needs the plugin's own
 * delivery (see `shell.js`).
 * @param options.registryIssue - The registry's verdict: `null` when it would
 * accept the combination.
 * @param options.conflicts - Commands already holding the combination, this one
 * excluded.
 * @returns `{target: 'registry'}` when the registry should store it,
 * `{target: 'plugin'}` when the plugin must, or `{target: 'refused', issue}`.
 */
export function decideStorage(options) {
  const { binding, platform, selfDelivery, registryIssue, conflicts } = options
  if (binding === null || binding === undefined) return { target: 'refused', issue: 'modifier-required' }
  if (binding.modifiers.length === 0) return { target: 'refused', issue: 'modifier-required' }
  // A conflict is a conflict wherever the binding is stored: the registry's
  // conflict list is a property of the combination, not of its owner.
  if (Array.isArray(conflicts) && conflicts.length > 0) {
    return { target: 'refused', issue: 'conflict', conflicts }
  }
  if (registryIssue === null || registryIssue === undefined) return { target: 'registry' }
  // The registry refuses it. That is only a misclassification when this plugin
  // may take the combination at all. `hijackIssue` is the gate, and it is
  // stricter than the registry's Desktop verdict because this plugin reads raw
  // DOM events in a document where the browser owns copy, paste, undo, and
  // select-all. See `shell.js`.
  if (selfDelivery !== true) return { target: 'refused', issue: registryIssue }
  const blocked = hijackIssue(binding, platform)
  if (blocked !== null) return { target: 'refused', issue: blocked }
  return { target: 'plugin' }
}

/**
 * Build the faces the settings page renders from.
 *
 * ## Why the page no longer reads the catalog directly
 *
 * A catalog row reports the *registry's* binding, which is empty for every
 * command this window cannot store — the case this plugin exists to work
 * around. The page therefore renders an effective row per owned command: the
 * registry's binding when there is one, the plugin's own when there is not, and
 * a `source` telling the two apart. Foreign rows still come straight from the
 * catalog, because they are not this plugin's to describe differently.
 *
 * @param deps - The plugin's shared faces: `ctx`, the preference store, the
 * shell classification, the locale reader, a warning reporter, and the three
 * catalog helpers (`catalogById`, `describe`, `clearRegistryBinding`).
 * @returns The service object consumed by `createSettingsPage`.
 */
export function createService(deps) {
  const { ctx, prefs, shell, t, warn, catalogById, describe, clearRegistryBinding } = deps

  /**
   * Describe one owned command as the page should show it.
   *
   * @param id - Command id.
   * @returns The row.
   */
  const ownedRow = (id) => {
    const rows = catalogById()
    const row = rows.get(id)
    const bindings = prefs.getSnapshot().bindings
    const registryBound = row?.binding !== null && row?.binding !== undefined
    const binding = registryBound ? row.binding : fallbackBinding(id, bindings, shell.platform)
    const keys = registryBound ? row.keys : presentKeys(binding, shell.platform)
    const modified = registryBound
      ? row.modified === true
      : hasOverride(bindings, id)
    return {
      id,
      label: row?.label ?? (() => id),
      binding: binding ?? null,
      keys: keys ?? [],
      modified,
      // The registry's own issue only describes the registry's binding; a
      // self-delivered combination is legal by construction.
      issue: registryBound ? (row.issue ?? null) : null,
      conflicts: registryBound ? (row.conflicts ?? []) : [],
      source: registryBound ? 'registry' : binding === null ? 'unbound' : 'plugin'
    }
  }

  return {
    /** Command ids editable from the page. */
    ownedCommandIds: new Set(OWNED_COMMANDS),

    /** Whether this window needs the plugin's own delivery. */
    selfDelivery: shell.selfDelivery === true,

    /**
     * Fixed keys this plugin handles outside the shortcut registry.
     *
     * They have no catalog row — the registry cannot hold their codes — so the
     * page reads them from here. They are shown as reference rows because a
     * binding that cannot be registered cannot be rebound either.
     *
     * @returns One entry per fixed key, localized at read time.
     */
    fixedKeys: () =>
      NAV_KEYS.map((key) => ({
        id: key.id,
        label: t(key.labelKey),
        keys: [key.cap],
        hint: t('row.fixedHint')
      })),

    /**
     * The effective rows for the commands this plugin owns.
     *
     * @returns One row per owned command, in id order.
     */
    ownedRows: () => OWNED_COMMANDS.map(ownedRow).sort((left, right) => left.id.localeCompare(right.id)),

    /**
     * The rows owned by other plugins and by DSH itself.
     *
     * @returns The catalog minus this plugin's own commands.
     */
    foreignRows: () => {
      const rows = ctx.shortcuts?.catalog?.getSnapshot?.()
      const list = Array.isArray(rows) ? rows : []
      return list
        .filter((row) => !OWNED_COMMANDS.includes(row.id))
        .sort((left, right) => left.id.localeCompare(right.id))
    },

    getCatalog: () => ctx.shortcuts.catalog.getSnapshot(),
    subscribeCatalog: (listener) => ctx.shortcuts.catalog.subscribe(listener),

    getPrefs: () => prefs.getSnapshot(),
    subscribePrefs: (listener) => prefs.subscribe(listener),
    setPref: (key, value) => {
      prefs.set(key, value)
    },

    describeBinding: (binding) => ctx.shortcuts.describeBinding(binding),

    /**
     * Persist one binding change.
     *
     * Three outcomes, and the order matters:
     *
     * 1. a combination the registry accepts is written there, so the
     *    application's own shortcut reference lists it and other plugins can
     *    see the row;
     * 2. a combination the registry refuses *only* because this window is
     *    classified as a browser is stored in this plugin's preference document
     *    and delivered from the raw input stream;
     * 3. anything else is refused, and the reason is returned so the page can
     *    say what happened instead of "the application did not accept the
     *    change".
     *
     * @param id - Command id.
     * @param binding - The new binding, or the string `'reset'`.
     * @returns A classified outcome: `{status: 'saved'}`, or a status with the
     * reason it was refused.
     */
    saveBinding: async (id, binding) => {
      if (!OWNED_COMMANDS.includes(id)) return { status: 'not-owned' }

      if (binding === 'reset') {
        prefs.setBinding(id, 'reset')
        const snapshot = ctx.shortcuts.config.getSnapshot()
        if (snapshot.status === 'unreadable') return { status: 'unreadable' }
        if (catalogById().get(id)?.modified === true) {
          const result = await ctx.shortcuts.edit({ type: 'reset', id }, snapshot.revision)
          if (result.status !== 'saved') return { status: result.status }
        }
        return { status: 'saved' }
      }

      const candidate = normalizeBinding(binding, shell.platform)
      if (candidate === null) return { status: 'refused', issue: 'modifier-required' }

      const described = describe(candidate)
      const decision = decideStorage({
        binding: candidate,
        platform: shell.platform,
        selfDelivery: shell.selfDelivery,
        registryIssue: described.issue,
        conflicts: described.conflicts.filter((value) => value !== id)
      })
      if (decision.target === 'refused') {
        return { status: 'refused', issue: decision.issue, conflicts: decision.conflicts }
      }

      if (decision.target === 'registry') {
        const snapshot = ctx.shortcuts.config.getSnapshot()
        if (snapshot.status === 'unreadable') return { status: 'unreadable' }
        // The registry takes it, so the plugin must stop delivering its own:
        // otherwise one press would run the action twice.
        prefs.setBinding(id, 'reset')
        const result = await ctx.shortcuts.edit({ type: 'set', id, binding: candidate }, snapshot.revision)
        if (result.status !== 'saved') {
          return { status: result.status, issue: result.issue ?? undefined, conflicts: result.conflicts }
        }
        return { status: 'saved' }
      }

      // Clear any registry binding first, for the same reason in reverse: a
      // command must never be live on both paths at once.
      await clearRegistryBinding(id)
      prefs.setBinding(id, candidate)
      return { status: 'saved' }
    },

    /**
     * Suspend or resume the shortcut service's own interception.
     *
     * @param active - Whether a recorder is open.
     * @returns Nothing.
     */
    setRecording: async (active) => {
      try {
        await ctx.shortcuts.recording(active)
      } catch (error) {
        warn('could not change recording state', error)
      }
    }
  }
}

/**
 * Reach Web storage without throwing in a locked-down context.
 *
 * Privacy modes and sandboxed frames can throw on property access itself, so the
 * accessor is guarded rather than the use.
 *
 * @returns A `Storage`, or `undefined`.
 */
function safeStorage() {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

export { OWNED_COMMANDS, NAV_KEYS }
