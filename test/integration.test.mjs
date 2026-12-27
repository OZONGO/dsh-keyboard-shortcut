/**
 * End-to-end simulation of the plugin against a DSH 0.4.0 shortcut registry.
 *
 * The other suites test this plugin's own modules. This one tests the *seam*: it
 * drives `lib/client.js` through a stand-in for
 * `@deepseek-ai/dsh-client-shortcuts` that reproduces the parts of the real
 * service the plugin depends on, transcribed from the 0.4.0-rc.1 package:
 *
 * - `detectEnvironment` classifies the window from `html[data-platform]`, and
 *   the packaged Desktop shell sets that marker from its preload;
 * - `resolveShortcutDefault` looks a default up by `${runtime}:${platform}`;
 * - `register` validates the effective default of **all six** profiles, not just
 *   the ones a command declares;
 * - a binding may carry a second physical code (`secondCode`), which is sorted
 *   and validated with the first;
 * - `bindingIssue` refuses Web combinations outside `isWebBindingAllowed`, and
 *   Windows/macOS Desktop admits bare keys and two-key chords;
 * - fixed actions live in `fixedCatalog` and take part in conflict checks;
 * - `ShortcutPersistence.edit` re-validates every write with it and answers
 *   `stale` when the revision moved;
 * - `observeFixedInput` fans every keydown out to its listeners before dispatch.
 *
 * The plugin used to deliver five combinations itself because the Desktop shell
 * of 0.2.x was classified as a browser. That path is gone: 0.3.0 marks the
 * document and provides the native keyboard bridge, so the registry owns every
 * binding and this suite pins that the plugin writes to it and nothing else.
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Every device profile the registry validates a default against. */
const PROFILES = [
  'desktop:windows',
  'desktop:macos',
  'desktop:linux',
  'web:windows',
  'web:macos',
  'web:linux'
]

/**
 * Load the built bundle and materialize its factory.
 *
 * The factory's only module request is `react`, and nothing this suite mounts
 * calls a hook, so a stub is enough.
 *
 * @returns The bundle's exports.
 */
function loadBundle() {
  const source = readFileSync(join(root, 'lib/client.js'), 'utf8')
  let registration
  const previous = globalThis.window
  globalThis.window = { __ModuleLoader__: { load: (value) => (registration = value) } }
  try {
    // eslint-disable-next-line no-eval -- the bundle is a script, not a module.
    ;(0, eval)(source)
  } finally {
    if (previous === undefined) delete globalThis.window
    else globalThis.window = previous
  }
  assert.notEqual(registration, undefined, 'the bundle must register with __ModuleLoader__')
  return registration.factory((spec) => {
    if (spec === 'react') return { createElement: () => undefined }
    throw new Error(`unexpected external: ${spec}`)
  })
}

/**
 * Reproduce `normalizeBinding` from the shipped shortcut service.
 *
 * @param binding - A declared binding.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns The normalized binding.
 */
function normalize(binding, platform) {
  const codes = [binding.code, ...(binding.secondCode === undefined ? [] : [binding.secondCode])]
  codes.sort()
  const modifiers = new Set(
    binding.modifiers.map((modifier) => (modifier === 'primary' ? (platform === 'macos' ? 'meta' : 'control') : modifier))
  )
  return {
    code: codes[0],
    ...(codes[1] === undefined ? {} : { secondCode: codes[1] }),
    modifiers: ['control', 'alt', 'shift', 'meta'].filter((modifier) => modifiers.has(modifier))
  }
}

/**
 * Reproduce `isWebBindingAllowed` from the shipped shortcut service.
 *
 * @param binding - A normalized binding.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns Whether the browser allowlist admits it.
 */
function webBindingAllowed(binding, platform) {
  if (binding.secondCode !== undefined) return false
  if (binding.modifiers.length >= 3) return true
  const primary = platform === 'macos' ? 'meta' : 'control'
  if (
    binding.modifiers.length === 1 &&
    ((['Comma', 'Backslash'].includes(binding.code) && binding.modifiers[0] === primary) ||
      (binding.code === 'Backquote' && binding.modifiers[0] === 'control'))
  ) {
    return true
  }
  if (
    binding.modifiers.length === 2 &&
    binding.modifiers.includes(primary) &&
    (binding.modifiers.includes('alt') || binding.modifiers.includes('shift'))
  ) {
    return true
  }
  return (
    (binding.code === 'Slash' && binding.modifiers.length === 1 && binding.modifiers[0] === primary) ||
    (binding.code === 'Comma' && binding.modifiers.includes(primary) && binding.modifiers.includes('shift')) ||
    (binding.code === 'Period' && binding.modifiers.includes(primary) && binding.modifiers.includes('shift'))
  )
}

/**
 * Reproduce `bindingIssue` from the shipped shortcut service.
 *
 * @param binding - A normalized binding.
 * @param runtime - `desktop` or `web`.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns The rejection reason, or `null`.
 */
function bindingIssue(binding, runtime, platform) {
  const { code, modifiers } = binding
  if (runtime === 'desktop' && (platform === 'windows' || platform === 'macos')) return null
  if (binding.secondCode !== undefined) return 'unsupported-key'
  if (modifiers.length === 0 || modifiers.every((modifier) => modifier === 'shift')) return 'modifier-required'
  if ((platform === 'windows' || platform === 'macos') && modifiers.length >= 3) return null
  if (runtime === 'web' && (platform === 'windows' || platform === 'macos') && webBindingAllowed(binding, platform)) return null
  const primary = modifiers.includes(platform === 'macos' ? 'meta' : 'control')
  if (
    ['Escape', 'Tab', 'Space', 'Backspace', 'Delete', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) ||
    (code === 'Enter' && !modifiers.includes('alt')) ||
    (primary && ['KeyC', 'KeyV', 'KeyX', 'KeyZ', 'KeyY', 'KeyQ', 'KeyH'].includes(code)) ||
    (primary && code === 'KeyA' && !modifiers.includes('shift')) ||
    (platform !== 'macos' && (modifiers.includes('meta') || (modifiers.includes('alt') && ['F4', 'F2'].includes(code)))) ||
    (platform === 'macos' && modifiers.includes('control') && modifiers.includes('meta')) ||
    (platform === 'macos' && modifiers.includes('alt') && !primary)
  ) {
    return 'reserved'
  }
  if (runtime === 'web' && !webBindingAllowed(binding, platform)) return 'unsupported-browser'
  return null
}

/**
 * Reproduce the effective binding of one command on one profile.
 *
 * @param command - The registered command.
 * @param overrides - The stored per-command overrides.
 * @param profile - `${runtime}:${platform}`.
 * @returns The binding, or `null`.
 */
function effective(command, overrides, profile) {
  const platform = profile.slice(profile.indexOf(':') + 1)
  const modified = Object.hasOwn(overrides, command.id)
  const candidate = modified ? overrides[command.id] : command.defaults?.[profile]
  return candidate === null || candidate === undefined ? null : normalize(candidate, platform)
}

/**
 * Stable index for a normalized binding, including an optional second code.
 *
 * @param binding - A normalized binding.
 * @returns The sorted key identity.
 */
function bindingKey(binding) {
  const codes = binding.secondCode === undefined ? [binding.code] : [binding.code, binding.secondCode].sort()
  return [...binding.modifiers, ...codes].join('+')
}

/**
 * Reproduce the 0.4.0 overlap rule: exact chords overlap only another identical
 * chord; a single key overlaps any chord containing that key with the same
 * modifiers.
 *
 * @param left - A normalized binding.
 * @param right - Another normalized binding.
 * @returns Whether the two bindings conflict.
 */
function overlappingBindings(left, right) {
  if (left.modifiers.join('+') !== right.modifiers.join('+')) return false
  if (left.secondCode !== undefined && right.secondCode !== undefined) return bindingKey(left) === bindingKey(right)
  return [left.code, left.secondCode].some(
    (code) => code !== undefined && (code === right.code || code === right.secondCode)
  )
}

/**
 * Build a stand-in for the shipped shortcut service.
 *
 * @param options - `runtime` (`desktop` or `web`), `platform`, the stored
 * override document, and whether the first write should lose a revision race.
 * @returns The service, its recorded commands, and its raw-input listeners.
 */
function shortcutService(options = {}) {
  const runtime = options.runtime ?? 'desktop'
  const platform = options.platform ?? 'windows'
  const commands = []
  const fixedCommands = []
  const observers = new Set()
  const catalog = []
  const fixedCatalog = []
  const catalogListeners = new Set()
  const fixedListeners = new Set()
  let overrides = { ...(options.overrides ?? {}) }
  let revision = 'rev-1'
  const edits = []

  /**
   * Recompute the catalog the way the real registry does.
   *
   * @returns Nothing.
   */
  const refresh = () => {
    catalog.length = 0
    fixedCatalog.length = 0
    const fixed = fixedCommands.flatMap((command) =>
      command.bindings.map((binding) => ({ id: command.id, binding: normalize(binding, platform) }))
    )
    for (const command of fixedCommands) {
      fixedCatalog.push({
        id: command.id,
        label: command.label(),
        keys: command.keys,
        group: command.group,
        bindings: command.bindings.map((binding) => normalize(binding, platform))
      })
    }
    const rows = commands.map((command) => {
      const binding = effective(command, overrides, `${runtime}:${platform}`)
      return {
        id: command.id,
        label: command.label,
        binding,
        modified: Object.hasOwn(overrides, command.id),
        issue: binding === null ? null : bindingIssue(binding, runtime, platform),
        keys:
          binding === null
            ? []
            : [...binding.modifiers, binding.code, ...(binding.secondCode === undefined ? [] : [binding.secondCode])],
        conflicts: []
      }
    })
    for (const row of rows) {
      if (row.binding === null) continue
      const conflicts = []
      for (const other of rows) {
        if (other.id === row.id || other.binding === null || other.issue !== null) continue
        if (!overlappingBindings(other.binding, row.binding)) continue
        // 0.4.0: an explicit override displaces a default; an unmodified row
        // reports the modified holder, while a modified row wins over defaults.
        if (!row.modified || other.modified) conflicts.push(other.id)
      }
      for (const fixedRow of fixed) {
        if (overlappingBindings(fixedRow.binding, row.binding)) conflicts.push(fixedRow.id)
      }
      row.conflicts = [...new Set(conflicts)]
    }
    catalog.push(...rows)
    for (const listener of [...catalogListeners]) listener()
    for (const listener of [...fixedListeners]) listener()
  }

  const service = {
    runtime,
    platform,
    commands,
    fixedCommands,
    observers,
    edits,
    catalog: {
      getSnapshot: () => [...catalog],
      subscribe: (listener) => {
        catalogListeners.add(listener)
        return () => catalogListeners.delete(listener)
      }
    },
    fixedCatalog: {
      getSnapshot: () => [...fixedCatalog],
      subscribe: (listener) => {
        fixedListeners.add(listener)
        return () => fixedListeners.delete(listener)
      }
    },
    config: {
      getSnapshot: () => ({
        status: 'ready',
        revision,
        document: { schemaVersion: 2, profiles: { [`${runtime}:${platform}`]: overrides } },
        usingDefaults: Object.keys(overrides).length === 0
      }),
      subscribe: () => () => {}
    },
    register(command) {
      // The 0.3.0 registry validates the effective default of every profile, so
      // a command that declares nothing for Web is only accepted because its
      // Web default resolves to null.
      for (const profile of PROFILES) {
        const declared = effective(command, {}, profile)
        if (declared === null) continue
        const [profileRuntime, profilePlatform] = profile.split(':')
        const issue = bindingIssue(declared, profileRuntime, profilePlatform)
        if (issue === 'unsupported-browser') throw new Error(`Unsupported Web shortcut: ${command.id}`)
        if (issue !== null) throw new Error(`Reserved shortcut default: ${command.id}`)
      }
      commands.push(command)
      refresh()
      return () => {
        const at = commands.indexOf(command)
        if (at !== -1) commands.splice(at, 1)
        refresh()
      }
    },
    registerFixed(command) {
      fixedCommands.push(command)
      refresh()
      return () => {
        const at = fixedCommands.indexOf(command)
        if (at !== -1) fixedCommands.splice(at, 1)
        refresh()
      }
    },
    observeFixedInput(listener) {
      observers.add(listener)
      return () => observers.delete(listener)
    },
    /**
     * Reproduce `ShortcutPersistence.edit`, including its validation step.
     *
     * @param edit - The `set` or `reset` operation.
     * @param reviewedRevision - The revision the caller reviewed.
     * @returns The classified outcome.
     */
    async edit(edit, reviewedRevision) {
      edits.push(edit)
      if (reviewedRevision !== revision) return { status: 'stale', snapshot: service.config.getSnapshot() }
      if (options.staleOnce === true && edits.length === 1) {
        // Another plugin registered a command between the read and the write.
        revision = `rev-${Number(revision.slice(4)) + 1}`
        return { status: 'stale', snapshot: service.config.getSnapshot() }
      }
      if (edit.type === 'reset') {
        delete overrides[edit.id]
      } else {
        const candidate = edit.binding === null ? null : normalize(edit.binding, platform)
        if (candidate !== null) {
          const issue = bindingIssue(candidate, runtime, platform)
          if (issue !== null) return { status: 'conflict', issue, conflicts: [] }
        }
        overrides = { ...overrides, [edit.id]: candidate }
      }
      revision = `rev-${Number(revision.slice(4)) + 1}`
      refresh()
      return { status: 'saved', snapshot: service.config.getSnapshot() }
    },
    async recording() {},
    describeBinding(binding) {
      const normalized = binding === null ? null : normalize(binding, platform)
      return {
        binding: normalized,
        keys: [],
        issue: normalized === null ? null : bindingIssue(normalized, runtime, platform),
        conflicts:
          normalized === null
            ? []
            : [
                ...catalog.filter((row) => row.binding !== null && overlappingBindings(row.binding, normalized)).map((row) => row.id),
                ...fixedCommands
                  .flatMap((command) => command.bindings)
                  .filter((candidate) => overlappingBindings(normalize(candidate, platform), normalized))
                  .map((candidate) =>
                    fixedCommands.find((command) => command.bindings.includes(candidate))?.id
                  )
              ].filter((id) => id !== undefined)
      }
    },
    async closeWindow() {}
  }
  if (options.builtin !== false) {
    // The built-in shortcut reference is registered inside the shell.overlay
    // injection in 0.4.0; seed it before the plugin in the default stand-in.
    service.register({
      id: 'shortcuts.open',
      label: () => 'Keyboard shortcuts',
      aliases: ['shortcuts', 'keyboard shortcuts'],
      defaults: Object.fromEntries(
        PROFILES.map((profile) => [profile, { code: 'Slash', modifiers: ['primary'] }])
      ),
      regions: ['page', 'editable', 'terminal'],
      modals: ['settings', 'shortcuts'],
      resolve: () => ({ status: 'pass' })
    })
  }
  return service
}

/**
 * Mount the plugin against the stand-in service.
 *
 * The preference document defaults to `takeOverShortcutKey: false`, so the
 * Ctrl+/ reconciliation — which writes to the registry on activation — does not
 * pollute a case's recorded edits. The case that exercises it asks for it.
 *
 * @param options - As for {@link shortcutService}, plus `prefs`, the seeded
 * preference document.
 * @returns The mounted faces.
 */
function mount(options = {}) {
  const service = options.service ?? shortcutService(options)
  const slots = []
  const effects = []
  const messages = []
  const previousWindow = globalThis.window
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = new Map()
  const storage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    get length() {
      return store.size
    },
    key: (index) => [...store.keys()][index] ?? null
  }
  store.set('dsh.keyboard-shortcut.v1', JSON.stringify(options.prefs ?? { takeOverShortcutKey: false }))
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true })
  globalThis.window = {
    addEventListener() {},
    removeEventListener() {}
  }
  try {
    const context = {
      effect(body, label) {
        effects.push(label)
        const disposer = body()
        return () => {
          if (typeof disposer === 'function') disposer()
        }
      },
      get: () => undefined,
      logger: { warn: (text) => messages.push(String(text)), error: (text) => messages.push(String(text)) },
      locale: {
        register: () => () => {},
        bind: () => (key, params) => (params === undefined ? key : `${key}:${JSON.stringify(params)}`)
      },
      slots: {
        inject(key, register) {
          const disposer = register()
          slots.push({ key, disposer })
          return () => disposer?.()
        },
        register(options, component) {
          slots.push({ key: options.name, options, component })
          return () => {}
        },
        entries: () => []
      },
      shortcuts: service
    }
    const exports = loadBundle()
    exports.apply(context)
    const page = slots.find((entry) => entry.key === 'settings.section')
    return { service, page, slots, messages, effects, context, exports }
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
    if (previousStorage === undefined) delete globalThis.localStorage
    else Object.defineProperty(globalThis, 'localStorage', previousStorage)
  }
}

/**
 * Build the page-facing service on top of a stand-in registry.
 *
 * The save path is driven directly rather than through a rendered page:
 * rendering would prove the markup and not the decision.
 *
 * @param options - As for {@link mount}.
 * @returns The service face and the registry it writes to.
 */
function serviceUnderTest(options = {}) {
  const mounted = mount(options)
  const { service, exports } = mounted
  const prefs = {
    value: { optimizeComposerKeys: false, takeOverShortcutKey: true },
    listeners: new Set(),
    getSnapshot() {
      return this.value
    },
    subscribe(listener) {
      this.listeners.add(listener)
      return () => this.listeners.delete(listener)
    },
    set(key, next) {
      this.value = { ...this.value, [key]: next }
      for (const listener of [...this.listeners]) listener()
    }
  }
  const catalogById = () => new Map(service.catalog.getSnapshot().map((row) => [row.id, row]))
  const describe = (binding) => {
    const described = service.describeBinding(binding)
    return {
      binding: described?.binding ?? null,
      issue: described?.issue ?? null,
      conflicts: described?.conflicts ?? []
    }
  }
  const face = exports.createService({
    ctx: { ...mounted.context, shortcuts: service },
    prefs,
    platform: service.platform,
    runtime: service.runtime,
    t: (key) => key,
    warn: () => {},
    catalogById,
    describe
  })
  return { face, service, prefs }
}

/**
 * Feed one raw keydown to every installed observer.
 *
 * @param service - The stand-in service.
 * @param gesture - Gesture fields.
 * @param context - Input context fields.
 * @returns Whether any observer consumed the stroke.
 */
function press(service, gesture, context = {}) {
  let consumed = false
  for (const observer of [...service.observers]) {
    observer({
      type: 'keydown',
      gesture: {
        composing: false,
        defaultPrevented: false,
        alt: false,
        control: false,
        meta: false,
        shift: false,
        ...gesture
      },
      context: { modal: null, region: 'page', ...context },
      consume: () => {
        consumed = true
      }
    })
  }
  return consumed
}

describe('the plugin against a 0.4.0 registry', () => {
  it('binds every declared default in a Desktop window', () => {
    // The packaged Desktop shell sets `html[data-platform]` and provides the
    // native keyboard bridge, so the registry resolves the `desktop:*` defaults
    // and dispatches them itself. The plugin writes nothing and listens for
    // nothing.
    const { service } = mount({ runtime: 'desktop', platform: 'windows' })
    const rows = new Map(service.catalog.getSnapshot().map((row) => [row.id, row]))
    assert.deepEqual(rows.get('keyboard-shortcut.cycle-permission').binding, {
      code: 'KeyQ',
      modifiers: ['control']
    })
    assert.deepEqual(rows.get('keyboard-shortcut.effort-down').binding, { code: 'Digit1', modifiers: ['control'] })
    assert.deepEqual(rows.get('keyboard-shortcut.effort-up').binding, { code: 'Digit2', modifiers: ['control'] })
    assert.deepEqual(rows.get('keyboard-shortcut.status-page').binding, { code: 'KeyA', modifiers: ['alt'] })
    assert.deepEqual(rows.get('keyboard-shortcut.toggle-todos').binding, { code: 'KeyL', modifiers: ['control'] })
    // `keyboard-shortcut.open` has no default: the built-in `shortcuts.open`
    // owns Ctrl+/ and is moved aside through the preference layer instead.
    assert.equal(rows.get('keyboard-shortcut.open').binding, null)

    assert.equal(service.observers.size, 1, 'only the page-key listener is installed')
    assert.equal(press(service, { code: 'Digit1', control: true }), false, 'the registry dispatches it, not the plugin')
  })

  it('ships unbound in a Web window and consumes nothing', () => {
    const { service } = mount({ runtime: 'web', platform: 'windows' })
    for (const command of service.commands.filter((entry) => entry.id.startsWith('keyboard-shortcut.'))) {
      const row = service.catalog.getSnapshot().find((entry) => entry.id === command.id)
      assert.equal(row.binding, null, `${command.id} must not declare a Web default`)
    }
    assert.equal(service.observers.size, 1, 'only the page-key listener is installed')
    assert.equal(
      press(service, { code: 'Digit1', control: true }),
      false,
      'the plugin must not consume a combination the registry does not hold'
    )
  })

  it('writes an admissible combination to the registry', async () => {
    const { face, service } = serviceUnderTest({ runtime: 'desktop', platform: 'windows' })
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', {
      code: 'KeyE',
      modifiers: ['control', 'shift']
    })
    assert.equal(outcome.status, 'saved')
    assert.deepEqual(
      service.catalog.getSnapshot().find((row) => row.id === 'keyboard-shortcut.effort-down').binding,
      { code: 'KeyE', modifiers: ['control', 'shift'] },
      'an admissible combination must be written to the registry'
    )
  })

  it('claims Ctrl+/ through the preference layer, not by declaring a default', async () => {
    // `shortcuts.open` owns Ctrl+/ as a built-in default, and two commands cannot
    // both default to one combination. The plugin therefore declares no default
    // for its own open command and writes a user-level override instead, which
    // is what makes the takeover visible and reversible in DSH's own shortcut
    // reference.
    const { service } = mount({ runtime: 'desktop', platform: 'windows', prefs: { takeOverShortcutKey: true } })
    await new Promise((resolve) => setTimeout(resolve, 10))

    const row = service.catalog.getSnapshot().find((entry) => entry.id === 'keyboard-shortcut.open')
    assert.deepEqual(row.binding, { code: 'Slash', modifiers: ['control'] })
    assert.deepEqual(service.edits.at(-1), {
      type: 'set',
      id: 'keyboard-shortcut.open',
      binding: { code: 'Slash', modifiers: ['primary'] }
    })
  })

  it('clears a built-in shortcuts.open that registers after this plugin', async () => {
    const { service } = mount({
      runtime: 'desktop',
      platform: 'windows',
      prefs: { takeOverShortcutKey: true },
      builtin: false
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    assert.equal(service.edits.length, 0, 'the plugin must wait for the built-in before claiming')

    service.register({
      id: 'shortcuts.open',
      label: () => 'Keyboard shortcuts',
      aliases: [],
      defaults: Object.fromEntries(
        PROFILES.map((profile) => [profile, { code: 'Slash', modifiers: ['primary'] }])
      ),
      regions: ['page', 'editable', 'terminal'],
      modals: ['settings', 'shortcuts'],
      resolve: () => ({ status: 'pass' })
    })
    await new Promise((resolve) => setTimeout(resolve, 50))

    const rows = new Map(service.catalog.getSnapshot().map((row) => [row.id, row]))
    assert.equal(rows.get('shortcuts.open').binding, null, 'the late built-in is explicitly cleared')
    assert.equal(rows.get('shortcuts.open').modified, true)
    assert.deepEqual(rows.get('keyboard-shortcut.open').binding, { code: 'Slash', modifiers: ['control'] })
    assert.equal(service.edits.at(-1).id, 'keyboard-shortcut.open')
  })

  it('refuses a reserved combination with its reason', async () => {
    // Desktop Linux keeps the reservation table, so Ctrl+C is reserved there
    // even though Desktop Windows short-circuits it.
    const { face, service } = serviceUnderTest({ runtime: 'desktop', platform: 'linux' })
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', { code: 'KeyC', modifiers: ['control'] })
    assert.equal(outcome.status, 'refused')
    assert.equal(outcome.issue, 'reserved')
    assert.equal(service.edits.length, 0, 'a refused combination must not reach the registry')
  })

  it('accepts a bare key on Desktop Windows/macOS', async () => {
    const { face } = serviceUnderTest({ runtime: 'desktop', platform: 'windows' })
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', { code: 'KeyE', modifiers: [] })
    assert.equal(outcome.status, 'saved')
  })

  it('refuses a bare key on Desktop Linux, where a modifier is still required', async () => {
    const { face } = serviceUnderTest({ runtime: 'desktop', platform: 'linux' })
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', { code: 'KeyE', modifiers: [] })
    assert.equal(outcome.status, 'refused')
    assert.equal(outcome.issue, 'modifier-required')
  })

  it('preserves a two-key chord and writes both codes to the registry', async () => {
    const { face, service } = serviceUnderTest({ runtime: 'desktop', platform: 'windows' })
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', {
      code: 'KeyR',
      secondCode: 'KeyE',
      modifiers: ['control']
    })
    assert.equal(outcome.status, 'saved')
    assert.deepEqual(
      service.catalog.getSnapshot().find((row) => row.id === 'keyboard-shortcut.effort-down').binding,
      { code: 'KeyE', secondCode: 'KeyR', modifiers: ['control'] }
    )
  })

  it('refuses a candidate that conflicts with a fixed action and names its id', async () => {
    const { face, service } = serviceUnderTest({ runtime: 'desktop', platform: 'windows' })
    service.registerFixed({
      id: 'fixed.slash',
      label: () => 'Slash',
      keys: ['/'],
      bindings: [{ code: 'Slash', modifiers: [] }],
      group: 'input'
    })
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', { code: 'Slash', modifiers: [] })
    assert.equal(outcome.status, 'refused')
    assert.equal(outcome.issue, 'conflict')
    assert.ok(outcome.conflicts.includes('fixed.slash'))
    assert.equal(service.edits.length, 0)
  })

  it('names the command that already holds the combination', async () => {
    const { face } = serviceUnderTest({ runtime: 'desktop', platform: 'windows' })
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', { code: 'KeyQ', modifiers: ['control'] })
    assert.equal(outcome.status, 'refused')
    assert.equal(outcome.issue, 'conflict')
    assert.ok(outcome.conflicts.includes('keyboard-shortcut.cycle-permission'), 'the holder must be named')
  })

  it('retries a write whose revision moved instead of reporting it', async () => {
    // Since 0.3.0 the registry re-syncs its definitions whenever a command
    // registers, so another plugin activating between the page reading a
    // revision and writing it is ordinary. A stale write changed nothing, so it
    // is retried; reporting it would look like a broken button.
    const { face, service } = serviceUnderTest({ runtime: 'desktop', platform: 'windows', staleOnce: true })
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', {
      code: 'KeyE',
      modifiers: ['control', 'shift']
    })
    assert.equal(outcome.status, 'saved')
    assert.equal(service.edits.length, 2, 'the first write lost the race and was retried')
  })

  it('restores the declared default on reset, and writes nothing when there is none', async () => {
    const { face, service } = serviceUnderTest({ runtime: 'desktop', platform: 'windows' })
    // Still on its declared default: there is nothing to reset.
    assert.equal((await face.saveBinding('keyboard-shortcut.effort-down', 'reset')).status, 'saved')
    assert.equal(service.edits.length, 0, 'a default binding needs no write')

    await face.saveBinding('keyboard-shortcut.effort-down', { code: 'KeyE', modifiers: ['control', 'shift'] })
    assert.equal((await face.saveBinding('keyboard-shortcut.effort-down', 'reset')).status, 'saved')
    assert.deepEqual(
      service.catalog.getSnapshot().find((row) => row.id === 'keyboard-shortcut.effort-down').binding,
      { code: 'Digit1', modifiers: ['control'] },
      'reset must fall back to the declared default'
    )
  })

  it('clears a binding with a null override and treats a second clear as a no-op', async () => {
    const { face, service } = serviceUnderTest({ runtime: 'desktop', platform: 'windows' })
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', 'clear')
    assert.equal(outcome.status, 'saved')
    const cleared = service.catalog.getSnapshot().find((row) => row.id === 'keyboard-shortcut.effort-down')
    assert.equal(cleared.binding, null, 'clear must leave the command unbound')
    assert.equal(cleared.modified, true, 'the explicit null override is a customisation')
    assert.deepEqual(service.edits.at(-1), {
      type: 'set',
      id: 'keyboard-shortcut.effort-down',
      binding: null
    })

    const before = service.edits.length
    assert.equal((await face.saveBinding('keyboard-shortcut.effort-down', 'clear')).status, 'saved')
    assert.equal(service.edits.length, before, 'an already-unbound command needs no write')
  })
})

describe('the status-page shortcut, end to end', () => {
  it('does not reveal a browser tab showing another page', async () => {
    const { openStatusPage, resetStatusPageMemory, BROWSER_STORE_PREFIX } = await import('../src/client/status-page.js')
    resetStatusPageMemory()

    const calls = []
    const tabs = [{ sessionId: 's1', tabId: 'tab-7', kind: 'browser', contentId: 'sidebar://browser/abc' }]
    const storage = {
      getItem: (key) =>
        key === `${BROWSER_STORE_PREFIX}s1`
          ? JSON.stringify({ byTab: { 'tab-7': { entries: [{ url: 'https://docs.example.test/' }], index: 0 } } })
          : null
    }
    const sidebar = {
      mounted: { getSnapshot: () => 's1', subscribe: () => () => {} },
      isExpanded: () => true,
      toggleExpanded: () => calls.push('expand'),
      focus: (id) => calls.push(`focus:${id}`),
      openTab: (kind, options) => calls.push(`open:${kind}:${options.params.url}`),
      openTabs: { getSnapshot: () => tabs }
    }

    assert.equal(openStatusPage(sidebar, { storage }), 'opened')
    assert.deepEqual(calls, ['open:browser:https://status.deepseek.com/'])
  })
})
