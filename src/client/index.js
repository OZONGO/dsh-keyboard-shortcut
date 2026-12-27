/**
 * @module dsh-keyboard-shortcut/client
 *
 * Browser half of `dsh-keyboard-shortcut`.
 *
 * This module is the plugin's composition root: it owns the preference store,
 * the device profile, the notice surface, and every registration the plugin
 * contributes. The behaviour itself lives in the sibling modules, each of which
 * documents the DSH interface it depends on and what it does when that interface
 * is absent.
 *
 * ## What it contributes
 *
 * | Contribution | Seat |
 * |---|---|
 * | Keyboard Shortcuts page | `settings.section` |
 * | Keyboard glyph on its navigation row | `settings.section.icon` |
 * | Transient action feedback | `shell.overlay` |
 * | Six application commands | `ctx.shortcuts.register` |
 * | Previous/next input | `observeFixedInput` only — see `NAV_KEYS` |
 * | Composer Enter remap | capture-phase `keydown`, see `composer-keys.js` |
 *
 * ## Delivery
 *
 * The shortcut registry owns every combination this plugin declares: it stores
 * the binding, renders it in the application's shortcut reference, and
 * dispatches the key. One action per command is reachable from exactly one
 * place — the command's `resolve` — so a press can never run an action twice.
 *
 * The two page keys are the exception, and not by choice: the registry validates
 * every declared code against a closed whitelist that excludes `PageUp` and
 * `PageDown`, so they are read from `observeFixedInput` alone (see `NAV_KEYS`).
 *
 * Before DSH 0.3.0 the registry classified the packaged Desktop window as a Web
 * window, so this plugin delivered five combinations itself. DSH 0.3.0 marks the
 * document and provides the native keyboard bridge, so that path is gone;
 * `docs/design.md` keeps the reasoning.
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
import { KeyboardIcon } from './icons.js'
import { createPrefs } from './prefs.js'
import { createNotices, createNoticeOverlay } from './notices.js'
import { installComposerKeys } from './composer-keys.js'
import { createPermissionCatalog, cyclePermissionMode, permissionLabel } from './permission-cycle.js'
import { stepEffort } from './effort-step.js'
import { navigateInput } from './prompt-nav.js'
import { openStatusPage } from './status-page.js'
import { toggleTodoList } from './todo-toggle.js'
import { createSettingsPage } from './settings-page.js'
import {
  closeShortcutReference,
  openShortcutSection,
  reconcileShortcutKey,
  OPEN_COMMAND_ID,
  SECTION_ID
} from './open-settings.js'
import { readPlatform } from './platform.js'
import { DEFAULT_BINDINGS, DEFAULTED_COMMANDS, normalizeBinding } from './bindings.js'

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

/** Attempts allowed for one registry write that reports a stale revision. */
const WRITE_ATTEMPTS = 4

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

  // ── Device profile ────────────────────────────────────────────────────────
  // DSH 0.4.0's shortcut service publishes the profile and runtime it classified
  // the window as; that is authoritative because it also decides which binding
  // rules apply (Desktop Windows/macOS admit zero-modifier and two-key chords,
  // Web and Linux do not). The local reader is only a fallback for a reduced
  // composition or a test stub that omits the fields.
  const platform = ctx.shortcuts.platform ?? readPlatform()
  const runtime = ctx.shortcuts.runtime ?? 'web'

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
   * One action per command, reachable from one place.
   *
   * `available()` answers whether the command can run right now and returns the
   * locale key to show when it cannot; `run()` performs it. The registry's
   * `resolve` turns the first into a `blocked` resolution and calls the second,
   * so the command's own row in DSH's shortcut reference shows why it cannot
   * run rather than failing silently.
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
        (outcome) => {
          const name = permissionLabel(permissionCatalog, outcome.option.value)
          if (outcome.status === 'risky') {
            notices.show(t('toast.permissionRisky', { name }))
            return
          }
          notices.show(t('toast.permission', { name }))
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
      // DSH 0.4.0 allows continuable subagents to select their own model and
      // reasoning effort; one-shot and unknown addressed modes still belong to
      // the parent and are refused here.
      const address = sessions.subagentAddress?.(sessionId)
      if (address !== undefined && address.mode !== 'continuable') return 'toast.effortUnavailable'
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
      void openShortcutSection(ctx).catch((error) => {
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
   * Resolve the open-settings command for a live input context.
   *
   * Inside the shortcut-reference modal the command mirrors DSH's own
   * `shortcuts.open`: it closes that panel instead of stacking Settings on top
   * of it. In the Settings modal or outside a modal it opens this page. Other
   * modal owners still block the command, matching the built-in command.
   *
   * @param context - The shortcut service's input context.
   * @returns The resolution handed back to the shortcut registry.
   */
  const resolveOpen = (context) => {
    const modal = context?.modal ?? null
    if (modal === 'shortcuts') {
      return {
        status: 'handled',
        run: () => {
          closeShortcutReference()
        }
      }
    }
    if (modal !== null && modal !== 'settings') return { status: 'blocked', reason: 'modal' }
    return {
      status: 'handled',
      run: () => {
        runAction(OPEN_COMMAND_ID)
      }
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
    modals: id === OPEN_COMMAND_ID ? ['settings', 'shortcuts'] : [],
    resolve: (context) => {
      if (id === OPEN_COMMAND_ID) return resolveOpen(context)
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
   * @returns `{binding, issue, conflicts}`; `binding` is the registry's
   * canonical form (sorted codes, preserved `secondCode`, expanded and ordered
   * modifiers), and `issue` is `null` when the registry would accept the
   * combination.
   */
  const describe = (binding) => {
    try {
      const described = ctx.shortcuts.describeBinding(binding)
      return {
        binding: described?.binding ?? null,
        issue: described?.issue ?? null,
        conflicts: described?.conflicts ?? []
      }
    } catch {
      return { binding: null, issue: 'unsupported-key', conflicts: [] }
    }
  }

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
    platform,
    runtime,
    t,
    warn,
    catalogById,
    describe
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
  // The Settings shell declares `settings.section.icon` as an inline list slot
  // and renders it in each row's icon container, falling back to its own gear
  // for a section id it does not know. Registering here is the supported way to
  // give the row its glyph; no DOM patching is involved.
  ctx.slots.inject('settings.section.icon', () =>
    ctx.slots.register({ name: 'settings.section.icon', id: SECTION_ID }, KeyboardIcon)
  )

  // ── Ctrl+/ ────────────────────────────────────────────────────────────────
  let wanted = prefs.getSnapshot().takeOverShortcutKey === true
  let reconciling = false
  let settled
  let retryTimer

  /**
   * Retry the startup reconciliation until both commands are in the catalog.
   *
   * The built-in `shortcuts.open` is registered by another plugin, and the
   * catalog only populates once the shortcut service has read its
   * configuration, so neither may exist at the moment this plugin mounts. The
   * catalog subscription below also re-runs this as soon as the built-in
   * appears, so a plugin that registers first still clears the late built-in
   * row instead of leaving both commands contesting Ctrl+/.
   *
   * @param attempt - Attempts already spent.
   * @returns Nothing.
   */
  const clearRetry = () => {
    if (retryTimer !== undefined) {
      clearTimeout(retryTimer)
      retryTimer = undefined
    }
  }

  const reconcileWhenReady = (attempt) => {
    clearRetry()
    if (reconciling) return
    reconciling = true
    const target = wanted
    void reconcileShortcutKey(ctx, target).then((outcome) => {
      reconciling = false
      if (wanted !== target) {
        // The preference changed while this write was in flight; reconcile
        // again for the current state instead of recording a stale outcome.
        settled = undefined
        reconcileWhenReady(0)
        return
      }
      settled = outcome
      if (outcome === 'done' || outcome === 'skipped') return
      if (attempt >= RECONCILE_ATTEMPTS) {
        if (outcome !== 'not-registered') {
          warn(`Ctrl+/ was left with its built-in binding (${outcome})`)
        }
        return
      }
      retryTimer = setTimeout(() => {
        retryTimer = undefined
        reconcileWhenReady(attempt + 1)
      }, RECONCILE_DELAY_MS)
    })
  }

  ctx.effect(
    () =>
      prefs.subscribe(() => {
        const next = prefs.getSnapshot().takeOverShortcutKey === true
        if (next === wanted) return
        wanted = next
        settled = undefined
        reconcileWhenReady(0)
      }),
    'keyboard-shortcut: shortcut ownership'
  )

  // The built-in shortcut reference may register after this plugin. Re-run the
  // reconciliation when the catalog changes while the takeover is wanted and
  // has not reached a settled state yet.
  ctx.effect(() => {
    const catalog = ctx.shortcuts?.catalog
    if (typeof catalog?.subscribe !== 'function') return () => {}
    return catalog.subscribe(() => {
      if (!wanted || reconciling) return
      if (settled === 'done' || settled === 'skipped') return
      reconcileWhenReady(0)
    })
  }, 'keyboard-shortcut: shortcut catalog changes')

  ctx.effect(
    () => () => {
      clearRetry()
    },
    'keyboard-shortcut: shortcut retry timer'
  )

  if (wanted) reconcileWhenReady(0)
}

/**
 * Build the faces the settings page renders from.
 *
 * ## Why the page goes through a service rather than reading the catalog
 *
 * The page needs three things the raw catalog does not give it: the two page
 * keys, which have no catalog row at all (see `NAV_KEYS`), the refusal
 * classification of a save, and the list of commands this plugin may edit. The
 * service is that seam, and it keeps the component free of registry calls.
 *
 * @param deps - The plugin's shared faces: `ctx`, the preference store, the
 * device profile, the runtime (`desktop` or `web`), the locale reader, a warning
 * reporter, and the two catalog helpers (`catalogById`, `describe`).
 * @returns The service object consumed by `createSettingsPage`.
 */
export function createService(deps) {
  const { ctx, prefs, platform, runtime = 'web', t, warn, catalogById, describe } = deps

  /** Stable empty snapshot for a deployment without `fixedCatalog`. */
  const EMPTY_FIXED = Object.freeze([])

  /**
   * Read the registry's fixed-action catalog defensively.
   *
   * @returns The fixed rows, or a stable empty array when the service is absent.
   */
  const fixedCatalogSnapshot = () => {
    try {
      const rows = ctx.shortcuts?.fixedCatalog?.getSnapshot?.()
      return Array.isArray(rows) ? rows : EMPTY_FIXED
    } catch {
      return EMPTY_FIXED
    }
  }

  /**
   * Apply one registry edit, retrying a stale revision.
   *
   * `ShortcutPersistence` validates the revision it was handed and answers
   * `stale` when another writer moved the document first. Since DSH 0.3.0 the
   * registry re-syncs its definitions whenever any command registers, so another
   * plugin activating between this page reading a revision and writing it is
   * ordinary rather than rare. A stale write changed nothing, so retrying is
   * safe; a non-stale answer is returned as it came.
   *
   * @param edit - The `set` or `reset` operation.
   * @returns The registry's result, or `{status: 'stale'}` when every attempt
   * lost the race.
   */
  const writeEdit = async (edit) => {
    for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt += 1) {
      const snapshot = ctx.shortcuts.config.getSnapshot()
      if (snapshot.status === 'loading') {
        await new Promise((resolve) => {
          setTimeout(resolve, 50)
        })
        continue
      }
      if (snapshot.status === 'unreadable') return { status: 'unreadable' }
      const result = await ctx.shortcuts.edit(edit, snapshot.revision)
      if (result.status !== 'stale') return result
    }
    return { status: 'stale' }
  }

  /**
   * Describe one owned command as the page should show it.
   *
   * @param id - Command id.
   * @returns The row.
   */
  const ownedRow = (id) => {
    const row = catalogById().get(id)
    return {
      id,
      label: row?.label ?? (() => id),
      binding: row?.binding ?? null,
      keys: row?.keys ?? [],
      modified: row?.modified === true,
      issue: row?.issue ?? null,
      conflicts: row?.conflicts ?? []
    }
  }

  return {
    /** Command ids editable from the page. */
    ownedCommandIds: new Set(OWNED_COMMANDS),

    /** Device profile the registry classified this window as. */
    platform,

    /** Application shell (`desktop` or `web`) the registry classified. */
    runtime,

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
        keys: [key.cap]
      })),

    /**
     * The effective rows for the commands this plugin owns.
     *
     * @returns One row per owned command, in the plugin's declared order (the
     * open-settings command first, then the shortcuts it was built around).
     */
    ownedRows: () => OWNED_COMMANDS.map(ownedRow),

    /**
     * The rows owned by other plugins and by DSH itself.
     *
     * DSH 0.4.0 publishes fixed actions separately in `ctx.shortcuts.fixedCatalog`
     * (menu and input reservations such as `fixed.slash` or `fontSize.increase`).
     * They have no editable catalog row, so they are appended here as read-only
     * reference rows and are never offered as editable rows.
     *
     * @returns The catalog minus this plugin's own commands, plus the fixed
     * reference rows, sorted by id.
     */
    foreignRows: () => {
      const rows = ctx.shortcuts?.catalog?.getSnapshot?.()
      const list = Array.isArray(rows) ? rows : []
      const foreign = list
        .filter((row) => !OWNED_COMMANDS.includes(row.id))
      const fixed = fixedCatalogSnapshot()
        .filter((row) => row?.id !== undefined && !OWNED_COMMANDS.includes(row.id))
        .map((row) => ({
          id: row.id,
          label: row.label,
          keys: Array.isArray(row.keys) ? row.keys : [],
          aliases: [],
          binding: null,
          modified: false,
          issue: null,
          conflicts: []
        }))
      return [...foreign, ...fixed].sort((left, right) => left.id.localeCompare(right.id))
    },

    getCatalog: () => ctx.shortcuts.catalog.getSnapshot(),
    subscribeCatalog: (listener) => ctx.shortcuts.catalog.subscribe(listener),

    /**
     * Read the registry's read-only fixed-action catalog.
     *
     * @returns The fixed rows, or a stable empty array when the service is absent.
     */
    getFixedCatalog: () => fixedCatalogSnapshot(),

    /**
     * Subscribe to the registry's fixed-action catalog.
     *
     * @param listener - Called when the fixed catalog changes.
     * @returns A disposer; a no-op when the service is absent.
     */
    subscribeFixedCatalog: (listener) => {
      try {
        const off = ctx.shortcuts?.fixedCatalog?.subscribe?.(listener)
        return typeof off === 'function' ? off : () => {}
      } catch {
        return () => {}
      }
    },

    getPrefs: () => prefs.getSnapshot(),
    subscribePrefs: (listener) => prefs.subscribe(listener),
    setPref: (key, value) => {
      prefs.set(key, value)
    },

    describeBinding: (binding) => ctx.shortcuts.describeBinding(binding),

    /**
     * Persist one binding change.
     *
     * The registry is the only writer, so there are two outcomes: it takes the
     * combination, or it refuses it and the page reports the classification
     * instead of one generic sentence. A conflict is checked first because
     * "another command already holds this" is the actionable answer, and it is
     * a property of the combination rather than of its owner.
     *
     * @param id - Command id.
     * @param binding - The new binding, the string `'reset'` to restore the
     * declared default, or the string `'clear'` to leave the command unbound.
     * @returns A classified outcome: `{status: 'saved'}`, or a status with the
     * reason it was refused.
     */
    saveBinding: async (id, binding) => {
      if (!OWNED_COMMANDS.includes(id)) return { status: 'not-owned' }

      if (binding === 'reset') {
        // Nothing to reset when the command still holds its declared default.
        if (catalogById().get(id)?.modified !== true) return { status: 'saved' }
        const result = await writeEdit({ type: 'reset', id })
        if (result.status !== 'saved') return { status: result.status }
        return { status: 'saved' }
      }

      if (binding === 'clear') {
        // Nothing to clear when the command is already unbound; avoid an
        // empty override that would mark an untouched default as modified.
        if (catalogById().get(id)?.binding === null || catalogById().get(id)?.binding === undefined) {
          return { status: 'saved' }
        }
        const result = await writeEdit({ type: 'set', id, binding: null })
        if (result.status !== 'saved') {
          return { status: result.status, issue: result.issue ?? undefined, conflicts: result.conflicts }
        }
        return { status: 'saved' }
      }

      const candidate = normalizeBinding(binding, platform)
      if (candidate === null) return { status: 'refused', issue: 'unsupported-key' }

      const described = describe(candidate)
      const conflicts = (described.conflicts ?? []).filter((value) => value !== id)
      if (conflicts.length > 0) return { status: 'refused', issue: 'conflict', conflicts }
      if (described.issue !== null && described.issue !== undefined) {
        return { status: 'refused', issue: described.issue }
      }

      // Save the registry's canonical binding: codes sorted, secondCode
      // preserved, modifiers expanded and ordered. Whether a modifier is
      // required is the registry's rule per platform, so a bare key on Desktop
      // Windows/macOS is accepted here and Web/Linux refuse it through `issue`.
      const result = await writeEdit({ type: 'set', id, binding: described.binding ?? candidate })
      if (result.status !== 'saved') {
        return { status: result.status, issue: result.issue ?? undefined, conflicts: result.conflicts }
      }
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
