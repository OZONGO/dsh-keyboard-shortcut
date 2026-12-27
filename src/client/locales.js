/**
 * @module dsh-keyboard-shortcut/locales
 *
 * Bilingual copy for the Settings page and the shortcut reference rows.
 *
 * The dictionaries are registered through `ctx.locale.register(NS, {en, zh})`
 * and read through `ctx.locale.bind(NS)`, so the page follows the application
 * language without re-registering on every locale change.
 *
 * `en` is the key-set source of truth: `zh` must carry exactly the same keys,
 * and `test/locales.test.mjs` enforces that.
 */

/** Dictionary namespace owned by this plugin. */
export const NS = 'keyboard-shortcut'

/** English copy. */
export const en = {
  // Navigation and page chrome.
  'nav.title': 'Keyboard shortcuts',
  'page.title': 'Keyboard shortcuts',
  'page.description': 'Manage the shortcuts this plugin adds and how the composer responds to Enter.',
  'page.modified': '{count} customised',

  // Search.
  'search.placeholder': 'Search commands or keys',
  'search.label': 'Search shortcuts',
  'search.clear': 'Clear search',
  'search.results': '{count} shortcuts found',
  'search.empty': 'No shortcut matches this search.',

  // Sections.
  'section.plugin.title': 'Plugin shortcuts',
  'section.plugin.description': 'Shortcuts this plugin adds. Click a row or Change, then press a new combination.',
  'section.plugin.unboundNote':
    'This window has no default for {count} shortcuts: DSH does not admit their desktop combinations on the web, so the plugin declares them for the desktop app only. Choose Change to assign one here.',
  'section.core.title': 'Application shortcuts',
  'section.core.description':
    'Shortcuts from other plugins and from DSH itself, including read-only fixed actions. Read-only here; each stays owned by its own settings.',
  'section.core.expand': 'Show all {count}',
  'section.core.collapse': 'Hide',
  'section.input.title': 'Input behaviour',
  'section.input.description': 'Choose how the composer responds to Enter, and whether Ctrl+/ opens this page.',
  'section.empty': 'Nothing to show here.',

  // Binding rows.
  'row.unbound': 'No shortcut',
  'row.recording': 'Recording…',
  'row.recordHint': 'Recording — press a combination, or Escape to cancel',
  'row.remove': 'Clear',
  'row.restore': 'Restore default',
  'row.change': 'Change',
  'row.cancel': 'Cancel',
  'row.saved': 'Saved',
  'row.conflict': 'Conflicts with {ids}',
  'row.reserved': 'Reserved by the system',
  'row.unsupported': 'Not available here',
  'row.unsupportedKey': 'That key cannot be assigned',
  'row.needsModifier': 'A shortcut needs at least one modifier key',
  'row.tooManyKeys': 'A shortcut can use at most two non-modifier keys',
  'row.edit': 'Change binding for {label}',
  'row.removeLabel': 'Clear the binding for {label}',
  'row.restoreLabel': 'Restore the default binding for {label}',
  'section.fixed.title': 'Input navigation',
  'section.fixed.description': 'Handled directly by this plugin. They always work and cannot be changed.',

  // Input optimisation.
  'input.optimize.label': 'Use the optimised composer keys',
  'input.optimize.description':
    'Sends with Ctrl+Enter, inserts a line break with Enter, and uses the complementary Queue or Steer action with Shift+Enter.',
  'input.takeover.label': 'Use Ctrl+/ to open this page',
  'input.takeover.description':
    'Takes Ctrl+/ from the built-in shortcut reference. While that reference is open, Ctrl+/ closes it instead. Turn it off to restore the original binding.',

  // Save feedback.
  'status.failed': 'The application did not accept the change.',
  'status.stale': 'Another change was saved first, so this one was not applied. Try again.',
  'status.writeFailed': 'The shortcut file could not be written. Check that it is not read-only.',
  'status.notReady': 'The shortcut service is still loading. Try again in a moment.',
  'status.unreadable':
    'Key bindings could not be read, so editing is disabled. Repair the stored file and reopen the application.',

  // Shortcut command labels.
  'command.openSettings': 'Open keyboard shortcut settings',
  'command.cyclePermission': 'Cycle permission mode',
  'command.effortUp': 'Increase reasoning effort',
  'command.effortDown': 'Decrease reasoning effort',
  'command.previousInput': 'Go to previous input',
  'command.nextInput': 'Go to next input',
  'command.statusPage': 'Open the DeepSeek status page',
  'command.toggleTodos': 'Expand or collapse the task list',

  // Runtime feedback.
  'toast.permission': 'Permission mode: {name}',
  'toast.permissionRisky':
    'Not switched to {name}: confirm the risk in the permission picker or with /permission.',
  'toast.permissionUnavailable': 'Permission modes are unavailable in this session.',
  'toast.noSession': 'No session is open.',
  'toast.effortUp': 'Reasoning effort: {name}',
  'toast.effortDown': 'Reasoning effort: {name}',
  'toast.effortAtTop': 'Already at the highest reasoning effort.',
  'toast.effortAtBottom': 'Already at the lowest reasoning effort.',
  'toast.effortUnavailable': 'This model has no reasoning effort levels.',
  'toast.navUnavailable': 'No turn navigator is available for this session.',
  'toast.navAtEdge': 'No {direction} input to move to.',
  'toast.previous': 'previous',
  'toast.next': 'next',
  'toast.sidebarUnavailable': 'The sidebar is unavailable in this window.',
  'toast.todoUnavailable': 'This session has no task list.'
}

/** Simplified Chinese copy. Mirrors {@link en} key for key. */
export const zh = {
  'nav.title': '快捷键',
  'page.title': '快捷键',
  'page.description': '管理本插件提供的快捷键与输入行为。',
  'page.modified': '已自定义 {count} 项',

  'search.placeholder': '搜索命令或按键',
  'search.label': '搜索快捷键',
  'search.clear': '清除搜索',
  'search.results': '找到 {count} 个快捷键',
  'search.empty': '没有匹配的快捷键。',

  'section.plugin.title': '插件快捷键',
  'section.plugin.description': '本插件提供的快捷键。点击某一行或「修改」，再按下新的组合键。',
  'section.plugin.unboundNote': '当前窗口有 {count} 个快捷键没有默认值：DSH 的浏览器规则不接受这些桌面组合，所以插件只在桌面应用里声明了它们。选择「修改」可为当前窗口指定组合键。',
  'section.core.title': '应用快捷键',
  'section.core.description': '来自其他插件与 DSH 本身的快捷键，包括只读的固定动作。此处只读，仍由各自的设置页管理。',
  'section.core.expand': '展开全部 {count} 个',
  'section.core.collapse': '收起',
  'section.input.title': '输入行为',
  'section.input.description': '选择输入框的 Enter 行为，以及 Ctrl+/ 是否打开本页。',
  'section.empty': '暂无内容。',

  'row.unbound': '未设置',
  'row.recording': '录制中…',
  'row.recordHint': '录制中 —— 请按下新的组合键，或按 Esc 取消',
  'row.remove': '清除',
  'row.restore': '恢复默认',
  'row.change': '修改',
  'row.cancel': '取消',
  'row.saved': '已保存',
  'row.conflict': '与 {ids} 冲突',
  'row.reserved': '系统保留',
  'row.unsupported': '当前环境不可用',
  'row.unsupportedKey': '该按键无法被指定',
  'row.needsModifier': '快捷键至少需要一个修饰键',
  'row.tooManyKeys': '快捷键最多只能使用两个非修饰键',
  'row.edit': '修改「{label}」的按键',
  'row.removeLabel': '清除「{label}」的按键',
  'row.restoreLabel': '恢复「{label}」的默认按键',
  'section.fixed.title': '输入跳转',
  'section.fixed.description': '由本插件直接处理，始终生效，不能改键。',

  'input.optimize.label': '启用输入优化',
  'input.optimize.description':
    'Ctrl+Enter 发送消息，Enter 换行，Shift+Enter 使用互补的 Queue／Steer 方式。',
  'input.takeover.label': '用 Ctrl+/ 打开本页',
  'input.takeover.description': '接管原本属于 DSH 快捷键速查的 Ctrl+/。速查面板打开时，Ctrl+/ 会关闭该面板。关闭后恢复原绑定。',

  'status.failed': '应用没有接受这次修改。',
  'status.stale': '另一处修改先保存了，这次没有生效，请重试。',
  'status.writeFailed': '无法写入快捷键文件，请确认它不是只读的。',
  'status.notReady': '快捷键服务还在加载，请稍后再试。',
  'status.unreadable': '无法读取按键配置，编辑已禁用。请修复配置文件后重新打开应用。',

  'command.openSettings': '打开快捷键设置',
  'command.cyclePermission': '切换权限模式',
  'command.effortUp': '提高思考强度',
  'command.effortDown': '降低思考强度',
  'command.previousInput': '跳到上一条输入',
  'command.nextInput': '跳到下一条输入',
  'command.statusPage': '打开 DeepSeek 服务状态页',
  'command.toggleTodos': '展开或收起任务清单',

  'toast.permission': '权限模式：{name}',
  'toast.permissionRisky': '未切换到「{name}」：请在权限选择器中确认风险，或使用 /permission 命令启用。',
  'toast.permissionUnavailable': '当前会话无法使用权限模式。',
  'toast.noSession': '当前没有打开的会话。',
  'toast.effortUp': '思考强度：{name}',
  'toast.effortDown': '思考强度：{name}',
  'toast.effortAtTop': '已经是最高思考强度。',
  'toast.effortAtBottom': '已经是最低思考强度。',
  'toast.effortUnavailable': '当前模型没有思考强度等级。',
  'toast.navUnavailable': '当前会话没有可用的轮次导航。',
  'toast.navAtEdge': '没有{direction}一条输入了。',
  'toast.previous': '上',
  'toast.next': '下',
  'toast.sidebarUnavailable': '当前窗口没有可用的侧边栏。',
  'toast.todoUnavailable': '当前会话没有任务清单。'
}
