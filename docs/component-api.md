# 组件相关

> 客户端组件、它们之间的数据与回调契约，以及组件依赖的 DSH 插槽、快捷键服务接口和数据形状。
> 客户端代码没有对外导出的组件库：`createSettingsPage(service)`、`createNoticeOverlay(notices)` 返回的组件只注册进 DSH 的插槽。本文是内部参考，不是可复用的公共 API。
> 架构与决策见 [design.md](./design.md)，快捷键行为见 [shortcuts.md](./shortcuts.md)，构建与测试见 [development.md](./development.md)。

## 1. 定位与约定

- 纯客户端插件。`src/host/index.js` 只有 `name` 和一个空的 `apply`，存在的唯一目的就是给 DSH 一个 Host Loader 行，让 `dsh-client-modules` 去发现并加载 `dsh.client` 声明的浏览器半侧（见 §2）。
- 没有 JSX。所有组件都用 `import { createElement as h } from 'react'` 的 `h(...)` 调用；唯一的 React 依赖是 `require('react')`，由 DSH 的浏览器模块表提供（peer `^19.3.1`）。bundle 把 `react`、`react-dom`、`react/jsx-runtime`、`@deepseek-ai/*` 都标为 external，当前源码只实际 import 了 `react`。
- 用到的 hooks：`useState`、`useEffect`、`useMemo`、`useCallback`、`useSyncExternalStore`（只在 `settings-page.js` 与 `notices.js`）。
- 客户端全部接线在 `apply(ctx)` 里；`ctx.effect` 注册的监听/订阅和 `ctx.slots.inject` 的插槽注册都随插件卸载而释放。
- `inject = ['slots', 'locale', 'shortcuts']`。其余服务（`uiSession`、`sessions`、`remote`、`remote:permissionPresets`、`connection`、`settingsNavigation`、`modelDirectories`、`sidebarRight`）在需要时通过 `ctx.get(name)` 取；缺席时对应命令报告 `blocked` 或提示「不可用」，激活本身不解引用它们。
- 模块表：

| 文件 | 作用 | 主要导出 |
| --- | --- | --- |
| [src/client/index.js](../src/client/index.js) | 组合根：服务、命令、插槽、观察者、Ctrl+/ 协调 | `inject`、`apply`、`createService`、`OWNED_COMMANDS`、`NAV_KEYS` |
| [src/client/settings-page.js](../src/client/settings-page.js) | 设置页组件、录制器、失败文案、样式 | `createSettingsPage`、`describeFailure`、`keycaps`、`injectStyles`、`CSS`、`STYLESHEET` |
| [src/client/notices.js](../src/client/notices.js) | 操作提示 store + `shell.overlay` 组件 | `createNotices`、`createNoticeOverlay`、`NOTICE_CSS`、`NOTICE_STYLESHEET` |
| [src/client/icons.js](../src/client/icons.js) | 设置导航图标 | `KeyboardIcon`、`ICON_MEDIUM_STROKE` |
| [src/client/styles.js](../src/client/styles.js) | 引用计数的 `<style>` 生命周期 | `retainStylesheet` |
| [src/client/slots.js](../src/client/slots.js) | 设置页共用的 slot label 解析器 | `labelText` |
| [src/client/prefs.js](../src/client/prefs.js) | 两项设备本地偏好 | `STORAGE_KEY`、`DEFAULTS`、`readPrefs`、`createPrefs` |
| [src/client/platform.js](../src/client/platform.js) | 设备档位 | `readPlatform` |
| [src/client/bindings.js](../src/client/bindings.js) | 默认绑定、修饰键规范化 | `DEFAULT_BINDINGS`、`DEFAULTED_COMMANDS`、`normalizeBinding`、`MODIFIER_ORDER` |
| [src/client/locales.js](../src/client/locales.js) | en/zh 字典（各 70 个 key） | `NS`、`en`、`zh` |
| [src/client/open-settings.js](../src/client/open-settings.js) | 打开设置页、Ctrl+/ 接管、关闭参考面板 | `SECTION_ID`、`OPEN_COMMAND_ID`、`openShortcutSection`、`closeShortcutReference`、`reconcileShortcutKey`、`BUILTIN_COMMAND_ID`、`SHORTCUT_BINDING` |
| [src/client/permission-cycle.js](../src/client/permission-cycle.js) | 权限模式目录与循环 | `readPermissionMode`、`createPermissionCatalog`、`cyclePermissionMode`、`permissionLabel`、`PERMISSION_CUSTOM`、`PERMISSION_PROJECTION` |
| [src/client/effort-step.js](../src/client/effort-step.js) | 思考强度步进 | `readSelection`、`stepEffort`、`MODEL_SELECTION` |
| [src/client/prompt-nav.js](../src/client/prompt-nav.js) | PgUp/PgDn 轮次导航 | `navigateInput`、`MARK_PITCH_PX`、`RAIL_INSET_PX`、`TURN_ROW_SELECTOR` |
| [src/client/composer-keys.js](../src/client/composer-keys.js) | 输入框 Enter 手势重映射 | `installComposerKeys`、`COMPOSER_SELECTOR`、`MENU_SELECTOR`、`rewriteFor`、`applyFlags` |
| [src/client/status-page.js](../src/client/status-page.js) | 状态页标签复用 | `openStatusPage`、`isStatusAddress`、`browserTabAddress`、`resetStatusPageMemory`、`STATUS_URL`、`STATUS_HOST`、`BROWSER_KIND`、`BROWSER_STORE_PREFIX` |
| [src/client/todo-toggle.js](../src/client/todo-toggle.js) | 任务清单开关 | `toggleTodoList`、`PANEL_SELECTOR`、`COMPOSER_REGION` |
| [src/host/index.js](../src/host/index.js) | 空 Host 行 | `name`、`apply` |

## 2. 模块外壳与注册

### 2.1 包与 bundle

`package.json` 的关键字段：

```jsonc
{
  "name": "dsh-keyboard-shortcut",
  "main": "lib/index.js",
  "exports": { ".": "./lib/index.js", "./client": "./lib/client.js" /* … */ },
  "dsh": {
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": { "inject": [], "platform": "web" }
  },
  "engines": { "dsh": "^0.4.0-rc.1", "node": "^24.22.3 || >=26.13.1" },
  "peerDependencies": { "react": "^19.3.1" }
}
```

- `dsh.client` 只有 `platform: "web"` 和空的 `inject`；这里的 `inject` 是**包名**数组，本插件不依赖别的 client 包。
- `lib/client.js` 由 `scripts/build.mjs` 用 esbuild 打包后包在 kernel 的注册信封里：

```js
window.__ModuleLoader__.load({
  id: 'dsh-keyboard-shortcut',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })
    // bundled CommonJS
    return module.exports
  },
})
```

- 工厂的 exports 就是 `src/client/index.js` 的导出：`inject`、`apply`、`createService`、`OWNED_COMMANDS`、`NAV_KEYS`。
- `lib/index.js` 是 `src/host/index.js` 的逐字拷贝：`export const name = 'dsh-keyboard-shortcut'` + `export function apply(_ctx) {}`。
- `cordis.patch.yml` 插入一行 `{ id: keyboard-shortcut, name: 'dsh-keyboard-shortcut' }`。这是 Host Loader 的 row id，与设置 section id `keyboard-shortcut` 同名但不是一回事。
- 改了 `src/` 之后必须 `npm run build`；`npm run check` 比较 `lib/` 的字节。

### 2.2 `apply(ctx)` 的接线顺序

| 顺序 | 步骤 | 说明 |
| --- | --- | --- |
| 1 | locale | `ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'keyboard-shortcut: dictionaries')`；`const t = ctx.locale.bind(NS)`；`sectionLabel = () => t('nav.title')` |
| 2 | 设备档位 | `const platform = ctx.shortcuts.platform ?? readPlatform()`；`const runtime = ctx.shortcuts.runtime ?? 'web'`（0.4.0 服务直接发布分类结果） |
| 3 | 偏好 | `const prefs = createPrefs(safeStorage())`；`window.addEventListener('storage', onStorage)` 调 `prefs.adopt(event)`，effect 里移除 |
| 4 | 提示 | `const notices = createNotices()`；`ctx.effect` 里 `dispose()`；注册 `shell.overlay` 插槽 |
| 5 | 权限目录 | `const permissionCatalog = createPermissionCatalog(ctx)`；`ctx.effect` 里 `dispose()` |
| 6 | 动作表 | `actions = Map<id, { available(), run() }>`，六项（§7.2） |
| 7 | 注册命令 | 六个 `ctx.shortcuts.register(command)`，每个都包在 `ctx.effect` 里并单独 try/catch；冲突只 `warn` 并跳过该命令 |
| 8 | 翻页键 | `ctx.effect(() => ctx.shortcuts.observeFixedInput(...), 'keyboard-shortcut: prompt navigation')` |
| 9 | 输入框重映射 | `doc` 存在时 `ctx.effect(() => installComposerKeys(doc, () => prefs.getSnapshot().optimizeComposerKeys === true))` |
| 10 | 设置页 service | `createService({ ctx, prefs, platform, runtime, t, warn, catalogById, describe })` |
| 11 | 设置页插槽 | `ctx.slots.inject('settings.section', () => ctx.slots.register(…, createSettingsPage(service)))` |
| 12 | 导航图标插槽 | `ctx.slots.inject('settings.section.icon', () => ctx.slots.register({ name, id: SECTION_ID }, KeyboardIcon))` |
| 13 | Ctrl+/ | 订阅 prefs 的变化；`wanted` 为真时初始 `reconcileWhenReady(0)`（`RECONCILE_ATTEMPTS = 20`，attempt 从 0 起算，间隔 250ms）；同时订阅 `ctx.shortcuts.catalog`，晚到的 `shortcuts.open` 出现后重新协调 |

常量：`SECTION_ORDER = 5`、`RECONCILE_ATTEMPTS = 20`、`RECONCILE_DELAY_MS = 250`、`WRITE_ATTEMPTS = 4`、`REGIONS = ['page', 'editable']`。

### 2.3 三个插槽

| slot | 注册 options | 组件 | 说明 |
| --- | --- | --- | --- |
| `settings.section` | `{ name, id: 'keyboard-shortcut', order: 5, label: () => t('nav.title'), locale: 'keyboard-shortcut' }` | `KeyboardShortcutPage`（`createSettingsPage(service)` 的返回值） | 设置页，排在「通用」之后。`t` 来自注册里的 `locale`；DSH 0.4.0 通过 `settings.section.view` 工厂传入 owner props `{ close }`，本页没有使用 |
| `settings.section.icon` | `{ name, id: 'keyboard-shortcut' }` | `KeyboardIcon` | 导航行图标；`id` 必须等于目标 section 的 id。owner props 是 `{ size: 16, active }`，组件只读 `size`；没有注册时壳层回退默认齿轮 |
| `shell.overlay` | `{ name: 'shell.overlay', id: 'keyboard-shortcut-notices', order: 100 }` | `KeyboardShortcutNotices`（`createNoticeOverlay(notices)` 的返回值） | 全窗口浮层提示，无 owner props |

三个注册都写成 `ctx.slots.inject(name, () => ctx.slots.register(options, Component))`：`inject` 等 owner 声明该插槽后才执行回调；注册返回的 disposer 随插件作用域释放。

## 3. 运行时依赖对象

### 3.1 `ctx` 服务

| 服务 | 获取方式 | 本插件读取的成员 | 缺失时 |
| --- | --- | --- | --- |
| `slots` | 注入 | `inject`、`register` | 无法挂载 |
| `locale` | 注入 | `register(NS, {en, zh})`、`bind(NS)` | 无法挂载 |
| `shortcuts` | 注入 | `platform`、`runtime`、`register`、`observeFixedInput`、`catalog.{getSnapshot,subscribe}`、`fixedCatalog.{getSnapshot,subscribe}`、`config.getSnapshot`、`edit`、`describeBinding`、`recording` | 无法挂载 |
| `uiSession` | `ctx.get('uiSession')` | `adapter.current.getSnapshot()?.key` → 当前 session id | 退回 `sessions.list` 的第一个 id；再没有就报告无会话 |
| `sessions` | `ctx.get('sessions')` | `binding(id)?.session`、`list.getSnapshot().byId`、`subagentAddress(id)` | 相关命令 blocked / 跳过 |
| `remote` | `ctx.get('remote')` | `$on('permission-presets/catalog-changed', cb)` | 权限目录不自动刷新；`load()` 仍可读取 |
| `remote:permissionPresets` | `ctx.get('remote:permissionPresets')` | `catalog()` | 权限模式不可用 |
| `connection` | `ctx.get('connection')` | `generation.subscribe(cb)` | 不跟随重新连接刷新权限目录 |
| `settingsNavigation` | `ctx.get('settingsNavigation')` | `open({ section })` | 设置外壳未挂载，返回 `false` |
| `modelDirectories` | `ctx.get('modelDirectories')` | `directoryFor(sessionId)` → `{ load(), store.getSnapshot(), select() }` | 思考强度 blocked |
| `sidebarRight` | `ctx.get('sidebarRight')` | `mounted.getSnapshot()`、`openTabs.getSnapshot()`、`isExpanded()`、`toggleExpanded()`、`focus(tabId)`、`openTab(kind, { params })` | 状态页 blocked |
| `logger` | `ctx.logger?.warn` | 仅用于告警 | 回退 `console.warn` |
| `document` / `window` / `localStorage` | 全局，`typeof` 守卫 | DOM、事件、存储 | 相应功能降级（见各模块） |

辅助函数：

- `activeSessionId(ctx)`：优先 `ctx.get('uiSession')?.adapter?.current?.getSnapshot?.()?.key`（必须是 string），否则取 `sessions.list.getSnapshot().byId` 的第一个 key。
- `sessionFace(ctx, sessionId)`：`ctx.get('sessions')?.binding?.(sessionId)?.session`。
- `safeStorage()`：`try { return typeof localStorage === 'undefined' ? undefined : localStorage } catch { return undefined }`；`index.js` 与 `status-page.js` 各有一份。
- `warn(message, error)`：`ctx.logger?.warn` 优先，否则 `console.warn('[dsh-keyboard-shortcut] ' + message, error)`。

### 3.2 `t` 与 locale

- `NS = 'keyboard-shortcut'`；`t = ctx.locale.bind(NS)`；`t(key, params?)`。
- 字典在 [src/client/locales.js](../src/client/locales.js)，`en` / `zh` 各 70 个 key；`test/locales.test.mjs` 校验 key 集合、非空字符串和占位符集合一致。
- 占位符：`{name}`、`{ids}`、`{direction}`、`{label}`。调用示例：`t('toast.permission', { name })`、`t('row.conflict', { ids })`、`t('row.edit', { label })`。
- `sectionLabel` 是 thunk（`() => t('nav.title')`），让 ledger 在切换语言时重新读取；命令的 `label: () => t(labelKey)` 同理。
- 设置页组件里的 `t` 由插槽 `locale: NS` 作为标准 props 注入；组件外（`fixedKeys()`、`report` 以及各 action 里的 `notices.show(t(...))`）用闭包里的 `t`。

### 3.3 prefs store

`createPrefs(storage)` → `{ getSnapshot, subscribe, set, adopt }`，`storage` 可为 `undefined`。

| 成员 | 说明 |
| --- | --- |
| `getSnapshot()` | 返回当前值对象；未变化前保持同一个引用（`useSyncExternalStore` 需要） |
| `subscribe(listener)` | 返回取消函数；listener 抛错只 `console.error` |
| `set(key, next)` | 未知 key 抛 `unknown preference: <key>`；值没变则 no-op；先 `publish({ ...value, [key]: next })` 再 `storage.setItem(STORAGE_KEY, JSON.stringify(updated))`；写入失败只 `console.warn`，内存值已生效 |
| `adopt(event)` | `event.key === STORAGE_KEY` 时 `publish(readPrefs(storage))`，其他 key 忽略（供 `storage` 事件用） |

- `STORAGE_KEY = 'dsh.keyboard-shortcut.v1'`；`DEFAULTS = Object.freeze({ optimizeComposerKeys: false, takeOverShortcutKey: true })`。
- `readPrefs(storage)`：缺失、读抛错、非法 JSON、非对象（null/数组/字符串）都返回 `{ ...DEFAULTS }`；只复制声明过且类型为 boolean 的字段，未知字段忽略。
- `apply` 里注册 `window.addEventListener('storage', onStorage)` 并 `prefs.adopt(event)`，effect cleanup 移除。
- 偏好按设备/来源（origin）保存，不进 Host 设置文档。

### 3.4 notices store

`createNotices()` → `{ get, subscribe, show, dispose }`。

- 状态：`current: undefined | { text, seq }`；`VISIBLE_MS = 2200`。
- `show(text)`：非字符串或空串忽略；`current?.text === text` 时直接返回（不重启计时器）；否则清旧 timer → `publish({ text, seq: (current?.seq ?? 0) + 1 })` → `setTimeout` 2200ms 后（若仍是这条 text）`publish(undefined)`。
- `subscribe(listener)` 返回取消函数；listener 异常被捕获并 `console.error`。
- `dispose()` 清 timer 与 listeners，不 publish `undefined`。

### 3.5 service

`createService(deps)` 的 `deps` 是 `{ ctx, prefs, platform, t, warn, catalogById, describe }`，全部被闭包捕获；返回值是 `createSettingsPage` 唯一看到的接口，详见 §6。`index.js` 里 `catalogById()` 把 `ctx.shortcuts.catalog.getSnapshot()` 变成 `Map<id, row>`；`describe(binding)` 包住 `ctx.shortcuts.describeBinding(binding)` 并吞掉异常（→ `{ issue: 'unsupported-key', conflicts: [] }`）。

## 4. 组件总览

| 组件 | 定义/工厂 | props | 一句话 |
| --- | --- | --- | --- |
| `KeyboardShortcutPage` | `createSettingsPage(service)` 返回的函数 | `{ t, close? }` | 设置页根组件；只读 `t` |
| `EditableRow` | `settings-page.js` 内部 | `{ row, t, recordingId, setRecordingId, save, describeBinding, nameOf }` | 本插件拥有的可改键行 + 录制器 |
| `ReferenceRow` | `settings-page.js` 内部 | `{ row, t }` | 只读参考行（翻页键 / 应用快捷键） |
| `PreferenceRow` | `settings-page.js` 内部 | `{ label, description, value, onChange, preference }` | 开关行（输入行为） |
| `SearchField` | `settings-page.js` 内部 | `{ query, onChange, inputRef, t }` | 页面顶部的搜索框 |
| `Section` | `settings-page.js` 内部 | `{ title, description?, count?, action?, name, children }` | 带标题、数量与 `data-shortcut-section` 的分组 |
| `KeyboardShortcutNotices` | `createNoticeOverlay(notices)` 返回的函数 | 无 | `shell.overlay` 提示 |
| `KeyboardIcon` | `icons.js` | `{ size?, active? }` | 设置导航行键盘图标 |

组件树（设置页）：

```
KeyboardShortcutPage
├─ header.dshKbd_header
│  ├─ div.dshKbd_titleRow → h2.dshKbd_title + span.dshKbd_modified（modifiedCount > 0）
│  └─ p.dshKbd_intro
├─ div.dshKbd_search[role=search] → SearchField（input + 清除按钮）
├─ p.dshKbd_searchSummary（仅过滤中：search.results / search.empty）
├─ section[data-shortcut-section=plugin] 插件快捷键
│  ├─ p.dshKbd_note（有未修改的未绑定行时）
│  └─ div.dshKbd_card → EditableRow × shownRows
├─ section[data-shortcut-section=input] 输入行为（过滤中隐藏）
│  └─ div.dshKbd_card → PreferenceRow × 2
├─ section[data-shortcut-section=fixed] 输入跳转
│  └─ div.dshKbd_card → ReferenceRow × shownFixed
└─ section[data-shortcut-section=core] 应用快捷键
   ├─ 头部右侧：展开/收起按钮（过滤中隐藏）
   └─ div.dshKbd_card[hidden] → ReferenceRow × shownOthers
```

辅助函数（非组件）：`keycaps(keys, t)`、`describeFailure(outcome, t, nameOf?)`、`matchesQuery(row, query)`、`makeRecorder(props)`（内部）、`injectStyles(doc)`、`labelText(label)`。

## 5. 组件参考

### 5.1 `KeyboardShortcutPage({ t })` — `createSettingsPage(service)`

- 订阅：
  - `catalog = useSyncExternalStore(service.subscribeCatalog, service.getCatalog, service.getCatalog)`
  - `fixedCatalog = useSyncExternalStore(service.subscribeFixedCatalog, service.getFixedCatalog, service.getFixedCatalog)`
  - `prefs = useSyncExternalStore(service.subscribePrefs, service.getPrefs, service.getPrefs)`
  - 三个 `getServerSnapshot` 都传了，`react-dom/server` 的静态渲染测试依赖它。
- 本地 state：`recordingId`、`query`（默认 `''`）、`referenceOpen`（默认 `false`）；`searchRef`、`referenceId = useId()`。
- Effect：
  - 挂载时 `injectStyles(document)`，返回 `retainStylesheet` 的释放函数（卸载移除 `<style>`）。
  - `[recordingId]`：`void service.setRecording(recordingId !== undefined)`；cleanup 在 `recordingId !== undefined` 时 `void service.setRecording(false)`。
- 派生（`useMemo`）：`rows = service.ownedRows()`、`others = service.foreignRows()`（依赖 `catalog, fixedCatalog, prefs, service`）、`fixed = service.fixedKeys()`（依赖 `service, t`）。`labelsById` 从 `catalog`、`rows` 与 `fixedCatalog` 的 `labelText` 建 id→label 的 Map，`nameOf = useCallback(id => labelsById.get(id) ?? id)`。`desktopChords = service.runtime === 'desktop' && (platform === 'windows' || platform === 'macos')`。
- 过滤：`filtering = query.trim() !== ''`；`shownRows / shownFixed / shownOthers` 用 `matchesQuery(row, query)`；`totalMatches` 为三者之和。过滤中隐藏输入行为区与展开按钮；`hidden` 属性为 `!filtering && !referenceOpen`，所以搜索时应用快捷键参考自动展开。`totalMatches === 0` 时只有 `search.empty`。
- 渲染顺序：
  1. `header`：`h2.dshKbd_title` = `t('page.title')`；`modifiedCount > 0` 时 `span.dshKbd_modified` = `t('page.modified', { count })`；`p.dshKbd_intro` = `t('page.description')`。
  2. `SearchField`：`role="search"`，`input[type=search]`，placeholder `search.placeholder`，`aria-label` = `search.label`；有 query 时显示清除按钮（`search.clear`）。在搜索框按 Escape 会清空 query 并 `stopPropagation()`，不关闭设置面板。
  3. 过滤中 `p.dshKbd_searchSummary[role=status]`。
  4. `Section` 插件快捷键（`name: 'plugin'`，`count: shownRows.length`）：`unboundDefaultCount > 0`（未修改且 `binding == null` 的行数）时先渲染 `p.dshKbd_note`（`section.plugin.unboundNote`，`{ count: unboundDefaultCount }`）；`div.dshKbd_card` 包住 `EditableRow`。
  5. `Section` 输入行为（`name: 'input'`，过滤中隐藏）：两个 `PreferenceRow` —— `optimizeComposerKeys` 与 `takeOverShortcutKey`。
  6. `Section` 输入跳转（`name: 'fixed'`）：`ReferenceRow`。
  7. `Section` 应用快捷键（`name: 'core'`）：头部右侧是展开/收起按钮（`aria-expanded`、`aria-controls=referenceId`），`div.dshKbd_card[id=referenceId][hidden]` 包住 `ReferenceRow`。
- 三个列表为空时都显示 `p.dshKbd_empty`，文案为 `t('section.empty')`。
- props 只读 `t`；owner props 的 `close` 没有用到（关闭由设置壳层的 header / 遮罩 / Escape 负责）。

### 5.2 `EditableRow` 与录制器

| prop | 说明 |
| --- | --- |
| `row` | owned row（§6）：`{ id, label, binding, keys, modified, issue, conflicts }` |
| `t` | locale reader |
| `recordingId` | 当前录制行 id，或 `undefined` |
| `setRecordingId` | `(id \| undefined) => void`，进入/退出录制 |
| `save` | `service.saveBinding`：`(id, binding \| 'reset' \| 'clear') => Promise<Outcome>` |
| `describeBinding` | `(binding) => { binding, issue, conflicts }`，候选组合检查 |
| `nameOf` | `(id) => string`，把冲突 id 解析为目录 label（找不到回退 id） |

- 本地 state：`feedback: { tone: 'ok' \| 'error', text } \| undefined`、`busy: boolean`；`rowButtonRef` 与 `wasActive` ref 用于把焦点还给行。
- `active = recordingId === row.id`。
- 冲突提示（`useMemo`）：`row.binding != null` 时调用 `describeBinding?.(row.binding)?.conflicts ?? []`，过滤掉 `row.id`，再经 `nameOf` 映射为 label。不读 `row.conflicts`（那是已提交配置算出来的）。
- 行内提示：`feedback` 优先；否则 `issue`（`reserved` / `unsupported-browser` / `modifier-required` / `unsupported-key`）；再否则冲突文案 `row.conflict { ids }`。失败用 `dshKbd_rowHintError` + `role=alert`，成功用 `dshKbd_rowHintOk` + `role=status` 且 2.4 秒后清掉。
- `commit(binding, message?)`：`setRecordingId(undefined)`；有 `message` 时 `setFeedback({tone:'error', text: message})` 并返回；否则 `setBusy(true)` → `finish(await save(row.id, binding))` → `setBusy(false)`。`finish`：`saved` → `{tone:'ok', text: t('row.saved')}`；否则 `{tone:'error', text: describeFailure(outcome, t, nameOf)}`。
- `cancel()`：`setRecordingId(undefined)` + `setFeedback(undefined)`。
- `run(operation)`：`save(row.id, 'reset' | 'clear')` 的同一 `finish` 路径；`busy` 时按钮 disabled。
- `useEffect([active, commit, cancel, t, desktopChords])`：active 时在 window 的 capture 阶段注册 `recorder.keydown`；`desktopChords` 时同时注册 `recorder.keyup`，cleanup 一起移除。
- `useEffect([active, recordingId])`：录制结束且没有别的行在录制时 `rowButtonRef.current?.focus()`（保存、Esc、Tab 取消后焦点回到行）；切到另一行时由那一行的「取消」`autoFocus` 接管。
- `useEffect([active, cancel])`：active 时在 document 的 capture 阶段监听 `focusin`；焦点移到行外（例如点搜索框）就 `cancel()`，让那个输入框接收键入而不是把字符录成组合键。
- 渲染：
  - 整行是绝对定位的 `<button class=dshKbd_rowButton aria-label=t('row.edit', {label})>`（active 时不渲染，busy 时 disabled）；`.rowText` / `.control` 靠 z-index 与 pointer-events 叠在它上面。
  - 左 `.rowText`：`.rowTitle`；active 时 `.rowHint[role=status]` = `row.recordHint`；`feedback` / `issue` / 冲突各占一个 `.rowHint`。
  - 右 `.control`：
    - active：`span.dshKbd_keys.dshKbd_recording` 显示 `t('row.recording')` + 「取消」按钮（`t('row.cancel')`，`autoFocus`）。
    - 非 active：`keycaps(row.keys, t)` + `aria-hidden` 的 `span` 视觉标签 `t('row.change')`（真正可操作、可聚焦的是整行按钮）。
    - `row.modified === true && !active` → 「恢复默认」按钮（`t('row.restore')`，`aria-label=t('row.restoreLabel', {label})`，`save(row.id, 'reset')`）。
    - `row.binding != null && !active` → 「清除」按钮（`t('row.remove')`，`aria-label=t('row.removeLabel', {label})`，`save(row.id, 'clear')`）。

`makeRecorder({ onCommit, onCancel, t, desktopChords = false })` 返回 `{ keydown, keyup }`：

- `Escape` → `preventDefault()`、`stopPropagation()`、`onCancel()`；`Tab` → `onCancel()` 但不 `preventDefault()`。
- `MODIFIER_CODES` 仅修饰键 → 忽略；`event.repeat` → 阻止并忽略。
- Web/Linux（`desktopChords = false`）：keydown 立即提交；按 `control, alt, shift, meta` 收集字面量修饰键；没有修饰键 → `onCommit(undefined, t('row.needsModifier'))`；否则 `onCommit({ code: event.code, modifiers })`。
- Windows/macOS Desktop（`desktopChords = true`）：keydown 记录一个或两个不同非修饰键和当时修饰键；第三个非修饰键 → `onCommit(undefined, t('row.tooManyKeys'))`；在第一个按下的非修饰键 keyup 时提交 `{ code, secondCode?, modifiers }`（0 个修饰键也允许）；只按修饰键不提交，第二个键先释放后仍保持待定。

`describeFailure(outcome, t, nameOf = (id) => id)`：

| outcome | 显示的 key |
| --- | --- |
| `status === 'conflict'`，或 `refused` + `issue: 'conflict'` | `conflicts` 非空 → `row.conflict { ids: conflicts.map(nameOf).join(', ') }`；否则 `status.failed` |
| `unreadable` | `status.unreadable` |
| `stale` | `status.stale` |
| `write-failed` | `status.writeFailed` |
| `not-ready` | `status.notReady` |
| `not-owned` | `status.failed` |
| `refused` + `issue: 'reserved'` | `row.reserved` |
| `refused` + `issue: 'modifier-required'` | `row.needsModifier` |
| `refused` + `issue: 'unsupported-key'` | `row.unsupportedKey` |
| `refused` + `issue: 'unsupported-browser'` | `row.unsupported` |
| 其他 | `status.failed` |

> 冲突有两种形状：页面自己的预检返回 `{status:'refused', issue:'conflict', conflicts}`，注册表持久层返回 `{status:'conflict', conflicts}`；两者必须走同一分支（此前只认后者，预检冲突会退化成 `status.failed`）。

### 5.3 `ReferenceRow`、`PreferenceRow`、`SearchField`、`Section` 与 `keycaps`

- **`ReferenceRow({ row, t })`**：`row = { id, label, keys }`。左侧 `.rowText` 只渲染 `labelText(row.label) || row.id`；右侧 `.control` 只有 `keycaps(row.keys, t)`，没有按钮。
- **`PreferenceRow({ label, description, value, onChange, preference })`**：`.switchRow` → `.rowText`（`.rowTitle` = label，`.rowHint` = description，`useId` 生成 `aria-describedby`）+ `<button type="button" role="switch" data-preference={preference} aria-checked={value} aria-label={label} aria-describedby=…>`；`value === true` 时 className 加 `dshKbd_switchOn`；点击调 `onChange(value !== true)`。
- **`SearchField({ query, onChange, inputRef, t })`**：`div.dshKbd_search[role=search]` → 搜索 SVG 图标、`input.dshKbd_searchInput[type=search]`、有 query 时的清除按钮 `button.dshKbd_searchClear`。Escape 在有 query 时清空并阻止冒泡。
- **`Section({ title, description, count, action, name, children })`**：`section[aria-labelledby]`（`useId`）→ `div.dshKbd_sectionHead`（`h3.dshKbd_sectionTitle` + `span.dshKbd_count` + 可选 `action`）；description 为 `p.dshKbd_sectionText`；`data-shortcut-section={name}`。
- **`keycaps(keys, t)`**：`keys` 不是数组或为空 → `span.dshKbd_keys` 里 `t('row.unbound')`；否则 `span.dshKbd_keys` 里逐项 `span`，`key === '+'` 用 `dshKbd_separator`，其余用 `dshKbd_key`（React key 为 `${key}:${index}`）。**不再自己补 `+`**：DSH 的 `presentBinding` 已经在 Windows 上把 `['Ctrl', '+', 'Q']` 这样交错好，macOS/Linux 则留空让 CSS gap 排版；额外补 `+` 会变成 `Ctrl + + + Q`。
- **`matchesQuery(row, query)`**：把 query 按空白切词（小写），每个词都必须在 `labelText(label)`、`keys`、`aliases`、`id` 拼成的字符串里出现；空 query 恒为 true。
### 5.4 `KeyboardShortcutNotices()` — `createNoticeOverlay(notices)`

- 无 props。`const notice = useSyncExternalStore(notices.subscribe, notices.get)`（**没有传 `getServerSnapshot`**；只在浏览器渲染，SSR 会抛）。
- 挂载时 `retainStylesheet(document, 'dsh-keyboard-shortcut/notices.css', STYLESHEET, 'src/client/notices.js')`，cleanup 释放。
- `notice === undefined` 时返回 `null`。
- 渲染：`div.dshKbdToastRoot[role=status][aria-live=polite]` → `div.dshKbdToast`（`key = notice.seq`）→ `notice.text`。
- 注册：`shell.overlay`，id `keyboard-shortcut-notices`，order 100。

### 5.5 `KeyboardIcon({ size, active })`

- `size = typeof props?.size === 'number' ? props.size : 16`；`active` 由 slot 传入但未使用。
- 返回 `<svg width={size} height={size} viewBox="0 0 16 16" fill="none" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable={false}>`。
- 子元素：`<rect x=1.65 y=4.5 width=12.7 height=7 rx=1.5 stroke="currentColor">`、上排 4 个键 tick、下排 3 个键 tick、空格键 `M4.65 10.05h6.7`；所有 stroke 都是 `currentColor`。
- `ICON_MEDIUM_STROKE = 1.3`；16×16、1.3 描边、圆角端点与 DSH 图标（`ICON_MEDIUM_STROKE`）一致。

## 6. 设置页服务 `createService`

`createService(deps)` 由 `apply` 调用；`test/integration.test.mjs` 也直接调用它来驱动保存路径（`exports.createService`）。`deps`：

| key | 值 |
| --- | --- |
| `ctx` | 客户端 context |
| `prefs` | `createPrefs(...)` 的 store |
| `platform` | `ctx.shortcuts.platform ?? readPlatform()` → `'windows' \| 'macos' \| 'linux'` |
| `runtime` | `ctx.shortcuts.runtime ?? 'web'` → `'desktop' \| 'web'` |
| `t` | `ctx.locale.bind(NS)` |
| `warn` | `(message, error) => void` |
| `catalogById` | `() => Map<id, catalog row>` |
| `describe` | `(binding) => { issue: BindingIssue \| null, conflicts: string[] }` |

返回值：

| 成员 | 说明 |
| --- | --- |
| `ownedCommandIds` | `Set(OWNED_COMMANDS)`；页面目前不读（§11） |
| `platform` / `runtime` | 注册表分类的设备平台与运行壳，用于选择 Desktop 双键录制规则 |
| `fixedKeys()` | `NAV_KEYS.map(key => ({ id: key.id, label: t(key.labelKey), keys: [key.cap] }))` |
| `ownedRows()` | `OWNED_COMMANDS.map(ownedRow)`（`open` 最先，其后按 `DEFAULTED_COMMANDS` 的顺序，不再按 id 排序） |
| `foreignRows()` | `ctx.shortcuts.catalog.getSnapshot()` 去掉 `OWNED_COMMANDS`，追加 `ctx.shortcuts.fixedCatalog` 的固定动作（映射为只读 `{ id, label, keys, aliases: [], binding: null, modified: false, issue: null, conflicts: [] }`），按 id 排序 |
| `getCatalog` / `subscribeCatalog` | 直接转发 `ctx.shortcuts.catalog.getSnapshot` / `.subscribe` |
| `getFixedCatalog` / `subscribeFixedCatalog` | 转发 `ctx.shortcuts.fixedCatalog.getSnapshot` / `.subscribe`，缺失时返回稳定空数组 / no-op |
| `getPrefs` / `subscribePrefs` | 直接转发 `prefs.getSnapshot` / `prefs.subscribe` |
| `setPref(key, value)` | `prefs.set(key, value)` |
| `describeBinding(binding)` | 直接调用 `ctx.shortcuts.describeBinding(binding)`（可能抛；返回值含 `binding/keys/issue/conflicts`） |
| `saveBinding(id, binding \| 'reset' \| 'clear')` | 见下 |
| `setRecording(active)` | `await ctx.shortcuts.recording(active)`；抛错时 `warn('could not change recording state', error)` 吞掉 |

owned row 的形状：

```js
{
  id: string,
  label: (() => string) | string,       // 目录行自带；目录里还没有该行时是 () => id
  binding: { code, secondCode?, modifiers } | null,
  keys: string[],                        // 已按平台格式化好的 keycap 标签
  modified: boolean,
  issue: 'reserved' | 'unsupported-browser' | 'modifier-required' | 'unsupported-key' | null,
  conflicts: string[],
}
```

`ownedRow(id)` 从目录取行并给缺省：`label: row?.label ?? (() => id)`、`binding: row?.binding ?? null`、`keys: row?.keys ?? []`、`modified: row?.modified === true`、`issue: row?.issue ?? null`、`conflicts: row?.conflicts ?? []`。`foreignRows()` 返回的目录行还带 `aliases`、`aria`；搜索读 `aliases`，其余只读 `label` / `keys`。

### 6.1 `saveBinding(id, binding)` 流程

1. `!OWNED_COMMANDS.includes(id)` → `{ status: 'not-owned' }`。
2. `binding === 'reset'`：`catalogById().get(id)?.modified !== true` → `{ status: 'saved' }`（没有可重置的覆盖，不写）；否则 `writeEdit({ type: 'reset', id })`，非 saved 原样返回 `{ status: result.status }`。
2b. `binding === 'clear'`：目录行的 `binding` 已是 `null`/`undefined` → `{ status: 'saved' }`（不写）；否则 `writeEdit({ type: 'set', id, binding: null })`，非 saved 原样返回 `{ status: result.status, issue: result.issue ?? undefined, conflicts: result.conflicts }`。
3. `candidate = normalizeBinding(binding, platform)`；为 `null` → `{ status: 'refused', issue: 'unsupported-key' }`。不再在插件侧按 `modifiers.length === 0` 拒绝，交给 `describeBinding().issue` 按平台判断。
4. `const described = describe(candidate)`（`describe` 返回 `{ binding, issue, conflicts }`）；`conflicts = described.conflicts.filter(v => v !== id)`；非空 → `{ status: 'refused', issue: 'conflict', conflicts }`；`described.issue !== null` → `{ status: 'refused', issue: described.issue }`。
5. `writeEdit({ type: 'set', id, binding: described.binding ?? candidate })`（使用注册表返回的规范化绑定，保留 `secondCode` 与排序后的 code）；`saved` → `{ status: 'saved' }`；否则 `{ status: result.status, issue: result.issue ?? undefined, conflicts: result.conflicts }`。

`writeEdit(edit)`：最多 `WRITE_ATTEMPTS = 4` 次循环——读 `ctx.shortcuts.config.getSnapshot()`；`status === 'loading'` 等 50ms 继续；`status === 'unreadable'` → `{ status: 'unreadable' }`；`await ctx.shortcuts.edit(edit, snapshot.revision)`；`status !== 'stale'` 原样返回；`stale` 继续下一轮；循环完返回 `{ status: 'stale' }`。

页面拿到的 outcome 与 `describeFailure` 的对应见 §5.2；`saveBinding` 还会透传注册表自己的 `conflict`（带 `issue` / `conflicts`）以及 `stale` / `unreadable` / `write-failed` / `not-ready`。

## 7. 快捷键命令与 DSH 接口契约

### 7.1 command 定义

`command(id, labelKey, aliases)` 生成传给 `ctx.shortcuts.register` 的对象：

```js
{
  id,
  label: () => t(labelKey),
  aliases,
  defaults: DEFAULT_BINDINGS[id] ?? {},
  regions: ['page', 'editable'],
  modals: id === OPEN_COMMAND_ID ? ['settings', 'shortcuts'] : [],
  resolve: (context) => {
    if (id === OPEN_COMMAND_ID) return resolveOpen(context)
    const action = actions.get(id)
    if (action === undefined) return { status: 'blocked', reason: t('toast.noSession') }
    const blocked = action.available()
    if (blocked !== undefined) return { status: 'blocked', reason: t(blocked) }
    return { status: 'handled', run: () => runAction(id) }
  }
}
```

- 普通命令的 `resolve` 不读 `ShortcutContext`；`keyboard-shortcut.open` 的 `resolveOpen(context)` 会看 `context.modal`：`shortcuts` 时关闭参考面板，`settings`/`null` 时打开设置页，其他模态返回 `blocked`。`regions` 不含 `terminal`；`modals: []` 表示 Web/Linux 下模态层会挡住普通命令，Windows/macOS Desktop 的绑定由 DSH 的适配器优先处理。
- `runAction(id)` 会再次检查 `available()`，有阻塞时 `notices.show(t(blocked))`；`run()` 包在 try/catch 里。

命令表：

| 命令 id | label key | aliases | 默认绑定（profile → binding） |
| --- | --- | --- | --- |
| `keyboard-shortcut.open` | `command.openSettings` | `keyboard shortcuts`、`keybindings`、`hotkeys` | 无（Ctrl+/ 走偏好层，见 §7.5） |
| `keyboard-shortcut.cycle-permission` | `command.cyclePermission` | `permission`、`sandbox`、`approval` | `desktop:windows`、`desktop:macos` → `{ code: 'KeyQ', modifiers: ['control'] }` |
| `keyboard-shortcut.effort-down` | `command.effortDown` | `reasoning effort`、`thinking level` | `desktop:windows`、`desktop:macos`、`desktop:linux` → `{ code: 'Digit1', modifiers: ['control'] }` |
| `keyboard-shortcut.effort-up` | `command.effortUp` | `reasoning effort`、`thinking level` | 三个 desktop 档位 → `{ code: 'Digit2', modifiers: ['control'] }` |
| `keyboard-shortcut.status-page` | `command.statusPage` | `status`、`deepseek status`、`service status` | 三个 desktop 档位 → `{ code: 'KeyA', modifiers: ['alt'] }` |
| `keyboard-shortcut.toggle-todos` | `command.toggleTodos` | `todo`、`task list`、`checklist` | 三个 desktop 档位 → `{ code: 'KeyL', modifiers: ['control'] }` |

- `DEFAULT_BINDINGS` 只声明 desktop 档位。DSH 注册时会按全部六个 profile 校验默认值；Web 档位会被浏览器放行规则拒绝，所以 Web 窗口里这些命令「未绑定但可手动绑定」。
- `control` 全部字面量写出，不用 `primary`：macOS 上 `primary` 是 Cmd，`Ctrl+Q` 会变成系统退出键。
- `DEFAULTED_COMMANDS = Object.keys(DEFAULT_BINDINGS)`；`OWNED_COMMANDS = [OPEN_COMMAND_ID, ...DEFAULTED_COMMANDS]`；`normalizeBinding(binding, platform)` 保留 `secondCode` 并排序两个 code、展开 `primary`、按 `['control','alt','shift','meta']` 排序并去重；`MODIFIER_ORDER` 导出同一顺序。
- DSH 的 code 白名单：`Key[A-Z]`、`Digit[0-9]`、`F1`–`F24`，加上 `Slash, Comma, Period, Backslash, Backquote, Minus, Equal, BracketLeft, BracketRight, Semicolon, Quote, Enter, Escape, Space, Tab, Backspace, Delete, ArrowUp, ArrowDown, ArrowLeft, ArrowRight`；**不含 PageUp / PageDown**（见 §7.3）。

### 7.2 动作表 `actions`

| id | `available()` 返回的阻塞 key | `run()` |
| --- | --- | --- |
| `keyboard-shortcut.cycle-permission` | 无 session → `toast.noSession` | `cyclePermissionMode(ctx, permissionCatalog, session)` 返回 `{ status: 'applied', option }` → notice `toast.permission { name }`；`{ status: 'risky', option }` → `toast.permissionRisky { name }` 且不调用 `/permission`；失败 → `report(error, 'toast.permissionUnavailable')` |
| `keyboard-shortcut.effort-down` | 无 session → `toast.noSession`；`one-shot` / `unknown` subagent → `toast.effortUnavailable`（`continuable` 允许）；无 `modelDirectories` → `toast.effortUnavailable` | `stepEffort(ctx, sessionId, -1)` → notice `toast.effortDown { name }`；`effort-at-top` / `effort-at-bottom` → 对应 toast；其他错误 → `toast.effortUnavailable` |
| `keyboard-shortcut.effort-up` | 同上 | `stepEffort(ctx, sessionId, 1)` → `toast.effortUp { name }`；错误同上 |
| `keyboard-shortcut.status-page` | 无 `sidebarRight` → `toast.sidebarUnavailable` | `openStatusPage(sidebar)`：`no-sidebar` → `toast.sidebarUnavailable`，`no-session` → `toast.noSession`，成功不提示 |
| `keyboard-shortcut.toggle-todos` | 无 `document` → `toast.todoUnavailable` | `toggleTodoList(doc)`：`unavailable` → `toast.todoUnavailable` |
| `keyboard-shortcut.open` | 永不阻塞 | `openShortcutSection(ctx, sectionLabel)`；失败 `warn('could not open the shortcut settings', error)` |

- `report(error, fallbackKey)`：`error.code === 'effort-at-top'` → `toast.effortAtTop`，`'effort-at-bottom'` → `toast.effortAtBottom`；否则 `console.error`，有 fallbackKey 时 `notices.show(t(fallbackKey))`。
- session 解析：`activeSessionId(ctx)` → `sessionFace(ctx, id)`；`effort` 的可用性检查还看 `sessions.binding(id) === undefined`、`sessions.subagentAddress?.(id)` 的 `mode !== 'continuable'`。

### 7.3 翻页键与 `observeFixedInput`

```js
const NAV_KEYS = [
  { id: 'nav.keyboard-shortcut.previous', code: 'PageUp',   cap: 'PgUp', labelKey: 'command.previousInput' },
  { id: 'nav.keyboard-shortcut.next',     code: 'PageDown', cap: 'PgDn', labelKey: 'command.nextInput' }
]
```

`ctx.effect(() => ctx.shortcuts.observeFixedInput(input => { ... }))` 的回调：

1. `input.type !== 'keydown'` 直接返回（`{ type: 'reset' }` 也忽略）。
2. `gesture.composing || gesture.defaultPrevented` 返回。
3. 任意修饰键（`gesture.alt || control || meta || shift`）返回。
4. `gesture.code` 不是 `PageUp` / `PageDown` 返回。
5. `context.modal !== null` 返回；`context.region === 'terminal'` 返回（终端自己用翻页键滚回滚）。
6. `doc === undefined` 返回。
7. `input.consume()`；`delta = code === 'PageUp' ? -1 : 1`；`navigateInput(doc, delta).then(outcome => ...)`：
   - `'edge'` → `notices.show(t('toast.navAtEdge', { direction: t(delta < 0 ? 'toast.previous' : 'toast.next') }))`
   - `'unavailable'` → `notices.show(t('toast.navUnavailable'))`
   - 失败 → `report(error, 'toast.navUnavailable')`

`ShortcutFixedInput`（DSH 契约）：

```ts
type ShortcutFixedInput =
  | { type: 'keydown'; gesture: ShortcutGesture; context: ShortcutContext; consume(): void }
  | { type: 'reset' }

type ShortcutGesture = {
  code: string; secondCode?: string
  control: boolean; alt: boolean; shift: boolean; meta: boolean
  repeat: boolean; composing: boolean; defaultPrevented: boolean
}
type ShortcutContext = { source?: 'keyboard'|'menu'|'iframe'|'webview'; region: 'page'|'editable'|'terminal'; modal: string|null; target: Element|null }
```

页面把这两个键作为只读行放在 `fixedKeys()` 里（`keys: [cap]`），它们**没有目录行、不能改键**：`registerFixed` 会先对所有 binding 调 `normalizeBinding`，而 `PageUp`/`PageDown` 不在白名单里，会抛 `Unsupported shortcut code: PageUp`。`observeFixedInput` 不依赖注册，键盘层把每个 keydown 都送给它。

### 7.4 用到的 shortcut 服务接口

- `ctx.shortcuts.register(command)` → disposer（本插件只注册 6 个可改键命令，不调用 `registerFixed`）。
- `ctx.shortcuts.observeFixedInput(listener)` → disposer（只用这一个观察者）。
- `ctx.shortcuts.catalog`：`{ getSnapshot(), subscribe(listener) }`；快照是 `ShortcutCatalogEntry[]`。
- `ctx.shortcuts.config.getSnapshot()`：`{ revision, sequence, document, status: 'loading'|'ready'|'unreadable', error, usingDefaults }`。
- `ctx.shortcuts.edit(edit, revision)` → `Promise<ShortcutSaveResult>`：`{ status: 'saved'|'stale'|'unreadable'|'write-failed'|'not-ready'|'conflict', snapshot, issue?, conflicts? }`。本插件用 `{ type:'set', id, binding }`（`binding` 可以是 `null`，即清除）和 `{ type:'reset', id }`（不用 `reset-all`）。
- `ctx.shortcuts.describeBinding(binding)` → `{ binding, keys, issue, conflicts }`；非法 code 会抛。`index.js` 的 `describe()` 包装后返回 `{ binding: described?.binding ?? null, issue: described?.issue ?? null, conflicts: described?.conflicts ?? [] }`，抛错 → `{ binding: null, issue: 'unsupported-key', conflicts: [] }`。`conflicts` 同时含可编辑命令和 `fixedCatalog` 的固定动作 id。
- `ctx.shortcuts.fixedCatalog` → `{ getSnapshot(), subscribe(listener) }`；快照是 `ShortcutFixedCatalogEntry[]`（`{ id, label, keys, bindings, group }`）。
- `ctx.shortcuts.recording(active)` → Promise；录制期间挂起原生键盘拦截。本插件不调用 `closeWindow` / `stopSequenceMs`，但使用 `runtime`、`platform` 与 `fixedCatalog`。

`ShortcutCatalogEntry`（页面用到的字段）：

```ts
{
  id: string
  label: string
  aliases: string[]
  keys: string[]                      // 已按平台格式化，Windows 含 '+' token
  aria: string | undefined
  binding: { code, secondCode?, modifiers } | null   // normalized
  modified: boolean                   // 当前 profile 是否有显式覆盖
  conflicts: string[]
  issue: 'reserved' | 'unsupported-browser' | 'modifier-required' | 'unsupported-key' | null
}
```

### 7.5 Ctrl+/ 接管与打开设置页

常量：

```js
SECTION_ID = 'keyboard-shortcut'
OPEN_COMMAND_ID = 'keyboard-shortcut.open'
BUILTIN_COMMAND_ID = 'shortcuts.open'
SHORTCUT_BINDING = { code: 'Slash', modifiers: ['primary'] }
```

`reconcileShortcutKey(ctx, enabled)` 是幂等的（只写与目标状态不同的部分），返回值是**终态分类**：`'done'` / `'skipped'` / `'not-registered'` / `'unavailable'` / 其他写入状态（`'unreadable'`、`'conflict'`、`'stale'`…）。

1. `rows = catalogById(ctx)` 为 `undefined` → `'unavailable'`；`mine = rows.get(OPEN_COMMAND_ID)` 不存在或 `builtin = rows.get(BUILTIN_COMMAND_ID)` 不存在 → `'not-registered'`（0.4.0 内置命令可能晚注册，等到它出现再接管）。
2. `mineIsBound = isWantedBinding(mine)`、`builtinHolds = isWantedBinding(builtin)`；`isWantedBinding(row)` = `binding.code === 'Slash' && binding.secondCode === undefined && binding.modifiers.length === 1 && ['control','meta'].includes(binding.modifiers[0])`。
3. `enabled === false`：如果 `mine.modified !== true && builtin?.modified !== true` → `'done'`；否则先 `reset OPEN_COMMAND_ID`（失败返回其 status），若 `builtin?.modified === true` 再 `reset BUILTIN_COMMAND_ID`；成功 → `'done'`。**先释放自己的、再恢复内置的**，否则会瞬时冲突。
4. `enabled === true`：
   - `mineIsBound && !builtinHolds` → `'done'`；
   - `builtinHolds && builtin?.modified === true && !mineIsBound` → `'skipped'`（用户自己把内置命令钉在这个组合上，不抢）；
   - `builtinHolds` → `set BUILTIN_COMMAND_ID binding:null`；失败返回 status；
   - `!mineIsBound` → `set OPEN_COMMAND_ID SHORTCUT_BINDING`；失败返回 status；
   - → `'done'`。
5. `writeShortcut(ctx, edit)`：`typeof ctx.shortcuts?.edit !== 'function'` → `'unavailable'`；否则最多 4 次：`config.status === 'loading'` 等 50ms 继续；`'unreadable'` 返回 `'unreadable'`；`edit(edit, snapshot.revision)` 为 `'saved'` 返回 `'saved'`，`'stale'` 重试，其他原样返回；循环完 `'stale'`。

`apply` 里的使用方式：`let wanted = prefs.getSnapshot().takeOverShortcutKey === true`；`prefs.subscribe` 里 `wanted` 变了就 `reconcileWhenReady(0)`；启动时若 `wanted` 则 `reconcileWhenReady(0)` —— `reconcileShortcutKey` 返回 `'done'` / `'skipped'` 停止，否则最多到 `RECONCILE_ATTEMPTS = 20`（从 0 起算，间隔 250ms），超过后若结果不是 `'not-registered'` 则 `warn`。同时订阅 `ctx.shortcuts.catalog`，`settled` 不是 `done`/`skipped` 时重新协调，晚到的 `shortcuts.open` 会被显式清空。

`openShortcutSection(ctx)`：`ctx.get('settingsNavigation')?.open({ section: SECTION_ID })` 可用则调用并返回 `true`，否则返回 `false`（旧的 slot store / DOM 回退已删除）。

`closeShortcutReference(doc)`：找到 `[data-shortcut-modal="shortcuts"]`；在 `document` 上派发 `new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })`，若 `dispatchEvent` 返回 `false`（模态层的 Escape 被消费）返回 `true`；否则点击面板 `header button` / 第一个按钮作为回退。

## 8. 其它运行时集成契约

### 8.1 `permission-cycle.js`

- `createPermissionCatalog(ctx)` → `{ load(), get(), failure(), dispose() }`：
  - `load()`：`remote = ctx.get('remote:permissionPresets')`；无 `catalog` 函数 → `failure = Error('the permission catalog is not available in this deployment')`，返回旧 `options`；否则 `epoch++`，`await remote.catalog()`；`disposed || epoch !== mine` 丢弃；`!result.ok` → `failure = Error(code + ': ' + message)`；成功 → `options = result.value.options.map(o => ({ ...o }))`，`failure = undefined`；返回 `options`。异常被捕获存进 `failure`。latest-wins。
  - 订阅先于首次读取：`ctx.get?.('remote')?.$on?.('permission-presets/catalog-changed', () => void load())`（try/catch），然后 `void load()`。
  - 若 `ctx.get('connection')?.generation.subscribe` 可用，代际变化时 `options = undefined`、`failure = undefined`、`epoch += 1` 并 `void load()`；`dispose()` 同时释放它。
  - `get()` → `options | undefined`；`failure()` → `Error | undefined`；`dispose()` → `disposed = true; off?.(); offGeneration?.()`。
  - option 形状：`{ value, name, description? }`。
- `readPermissionMode(session)` → `session.projections.faceOf('permissions').getSnapshot()?.currentValue`；`session === undefined` → `undefined`。
- `isRiskyPermission(value)` → `value === 'danger-full-access' || value === 'auto'`。
- `cyclePermissionMode(ctx, catalog, session)`：
  - `options = catalog.get() ?? await catalog.load()`；`undefined` → 抛 `catalog.failure() ?? Error('the permission catalog has no complete value')`；空数组 → 抛 `no permission modes are available`。
  - `current = readPermissionMode(session)`；`at = options.findIndex(o => o.value === current)`；`next = options[(at + 1) % options.length]`（`at === -1` 时取第一项，因此 `custom` / 已删除的 preset 会前进到第一项；末尾回绕到第一项）。
  - `if (isRiskyPermission(next.value)) return { status: 'risky', option: next }`（不调用命令，当前模式不变）。
  - 否则 `result = await session.command('/permission ' + next.value)`；`!result.ok` 抛 `permission switch failed: code: message`；`!result.value.matched` 抛 `the Host offers no /permission command`；成功返回 `{ status: 'applied', option: next }`。
- `permissionLabel(catalog, value)` → `catalog.get()?.find(o => o.value === value)?.name ?? value`。
- 常量：`PERMISSION_CUSTOM = 'custom'`、`PERMISSION_PROJECTION = 'permissions'`；0.4.0 服务名是 `remote:permissionPresets`，必须用 `ctx.get` 取。

### 8.2 `effort-step.js`

- `MODEL_SELECTION = 'modelSelection'`。
- `readSelection(ctx, sessionId)` → `ctx.get('sessions')?.binding?.(sessionId)?.session.projections.faceOf('modelSelection').getSnapshot()` → `projection?.next ?? projection?.lastUsed ?? undefined`。
- `stepEffort(ctx, sessionId, delta)`：
  1. `selection = readSelection(ctx, sessionId)`；`undefined` → 抛 `this session has no model selection yet`。
  2. `directories = ctx.get('modelDirectories')`；`undefined` → 抛 `the model directory is not available in this deployment`。
  3. `directory = directories.directoryFor(sessionId)`；`await directory.load()`；`state = directory.store.getSnapshot()`。
  4. 在 `state.groups` 里按 `selection.provider` 找 group、按 `selection.model` 找 model；`model.reasoning` 不存在或 `efforts.length === 0` → 抛 `this model advertises no reasoning effort levels`。
  5. `levels = reasoning.efforts`（数组顺序就是升级顺序）；`effective = selection.reasoningEffort ?? reasoning.defaultEffort`；`index = levels.findIndex(l => l.id === effective)`。
  6. `index === -1` 时：`delta < 0` → 抛 `Error('already at the lowest reasoning effort')` 且 `error.code = 'effort-at-bottom'`；向上则从 `from = -1` 开始。
  7. `from = index === -1 ? -1 : index`；`to = Math.min(Math.max(from + delta, 0), levels.length - 1)`；`to === index` → 抛 `already at the top/bottom reasoning effort`，`code = 'effort-at-top' | 'effort-at-bottom'`。
  8. `target = levels[to]`；`result = await directory.select({ provider: selection.provider, model: selection.model, reasoningEffort: target.id })`；`!result.ok` 抛 `code: message`；成功返回 `target.name`。
- 数据形状：`directory.store.getSnapshot()` → `{ current, groups: [{ id, models: [{ id, reasoning?: { efforts: [{ id, name }], defaultEffort? } }] }] }`；0.4.0 的 `select` 结果是 `RemoteResult<void>`（插件只检查 `.ok`）。

### 8.3 `prompt-nav.js`

- `navigateInput(doc, delta)` → `'moved' | 'edge' | 'unavailable'`；`delta = -1` 上一条、`+1` 下一条。
- DOM 契约：
  - 轮次导航条（rail）：含 `button[data-index]` 的 `<nav>`；优先选 `[data-conversation-region]` 内的，否则第一个。
  - marks：`button[data-index]`，`data-index` 为整数，按 index 排序；`aria-current="true"` 的 mark 是当前轮。
  - 当前未知时：`delta < 0` 点第一个 mark、`delta > 0` 点最后一个；否则 `target = current + delta`，`< 0` → `'edge'`。
  - 目标 mark 未挂载时：`scrollRailTo(rail, index)` —— scroller 为 `[class*="scroller"]` 或 rail 本身；`scrollTop = clamp(6 + index * 10 - clientHeight / 2, 0, scrollHeight - clientHeight)`；然后最多 30 个 animation frame 内每帧 `findRail(doc)` 重新找并尝试点击。
  - 兜底：没有 rail 时在 transcript 行 `[data-chat-turn]`（`data-chat-turn` 为整数）里找相邻轮，`scrollIntoView({ block: 'start', behavior: 'smooth' })`；有当前轮时找 `turn < current` 的最后一个或 `turn > current` 的第一个；无当前轮时取最后 / 第一个。
  - 失败返回：`clickMarkAsync` 失败 → `scrollTranscript` 成功则 `'moved'`，否则 `target === 0 ? 'edge' : 'unavailable'`；没有 rail 且 transcript 也找不到 → `'unavailable'`。
- 常量：`MARK_PITCH_PX = 10`、`RAIL_INSET_PX = 6`、`TURN_ROW_SELECTOR = '[data-chat-turn]'`。

### 8.4 `composer-keys.js`

- `installComposerKeys(doc, isEnabled)`：`view = doc.defaultView`；`null` 返回空 disposer；在 `view` 上 `addEventListener('keydown', onKeyDown, true)`，返回移除函数。`isEnabled()` 每次按键调用，所以切换偏好无需重装监听。
- `onKeyDown` 守卫（任一不满足就保持原行为）：
  - `!isEnabled()`；`event.key !== 'Enter' || event.code !== 'Enter'`；`event.isComposing || event.keyCode === 229`；`event.defaultPrevented`；
  - 不在 composer 里：`isComposerEvent(event)` 遍历 `event.composedPath()`，遇到 Element 先看 `node.closest('[inert]') !== null` → false，再看 `node.matches('[data-composer-input]')`，其 `contenteditable` 必须是 `'true'` 或 `''`（空串）；路径中没有则 false；
  - `doc.querySelector('[data-trigger-menu]') !== null`（斜杠/提及菜单开着时 Enter 要先选候选项）。
- `rewriteFor(event)` 的映射（只读四个布尔值）：

| 输入 | 输出 flags |
| --- | --- |
| `altKey` 或 `ctrlKey && metaKey` | `undefined`（不改） |
| `ctrlKey \|\| metaKey` | `{ shiftKey: false, ctrlKey: false, metaKey: false }`（变回裸 Enter → Send） |
| `shiftKey` | `{ shiftKey: false, ctrlKey: true, metaKey: false }`（互补 Queue/Steer） |
| 裸 Enter | `{ shiftKey: true, ctrlKey: false, metaKey: false }`（换行） |

- `applyFlags(event, next)`：对 `['shiftKey', 'ctrlKey', 'metaKey']` 逐个 `Object.defineProperty(event, flag, { value: next[flag] ?? false, configurable: true, enumerable: true, writable: true })`（用实例属性遮蔽 `KeyboardEvent.prototype` 的 getter，不改变浏览器自己的按键状态）；任何一次定义抛错 → 返回 false；最后回读三个 flag 校验，全部一致才 true。
- 不改 `altKey`；**不调用 `preventDefault` / `stopPropagation`**。选项关闭或守卫不满足时，事件完全按原样走。
- 选择器：`COMPOSER_SELECTOR = '[data-composer-input]'`、`MENU_SELECTOR = '[data-trigger-menu]'`。

### 8.5 `status-page.js`

- 常量：`STATUS_URL = 'https://status.deepseek.com/'`、`STATUS_HOST = 'status.deepseek.com'`、`BROWSER_KIND = 'browser'`、`BROWSER_STORE_PREFIX = 'dsh.sidebar-browser.v1.'`。
- `isStatusAddress(url)`：`new URL(url)` 的 `hostname.toLowerCase() === STATUS_HOST`；空串/非法 URL → false。整个 host 都算（站点会重定向到语言前缀）。
- `browserTabAddress(storage, sessionId, tabId)`：`storage.getItem(BROWSER_STORE_PREFIX + sessionId)` → `JSON.parse` → `state.byTab[tabId]` → `saved.index` 必须是非负 number → `saved.entries[index].url` 是 string 才返回；任何缺失/异常 → `undefined`。
  - 持久化形状：`{ byTab: { [tabId]: { entries: [{ url, title? }], index } } }`；新 tab 的 `index: -1` → `undefined`（未知，不是状态页）。
- `openStatusPage(sidebar, options = {})` → `'focused' | 'opened' | 'no-sidebar' | 'no-session'`：
  1. `sidebar === undefined` → `'no-sidebar'`。
  2. `mounted = sidebar.mounted?.getSnapshot?.()`；不是非空 string → `'no-session'`（当前屏幕的 session id）。
  3. `storage = 'storage' in options ? options.storage : safeStorage()`。
  4. `tabs = sidebar.openTabs?.getSnapshot?.() ?? []`；`mine = tabs.filter(t => t.kind === 'browser' && t.sessionId === mounted)`。
  5. 命中：`mine.find(t => isStatusAddress(addressOf(t.tabId)))`，或 `mine.find(t => addressOf(t.tabId) === undefined && t.tabId === lastOpened.get(mounted))`（刚打开、导航还没落盘的 tab）。
  6. 命中时：`sidebar.isExpanded?.() !== true` → `sidebar.toggleExpanded?.()`；`sidebar.focus?.(tabId)`；`lastOpened.set(mounted, tabId)`；返回 `'focused'`。
  7. 否则：记录打开前的 tab id 集合 → `sidebar.openTab('browser', { params: { url: STATUS_URL } })` → 读 `openTabs.getSnapshot()` 找出新出现的 browser tab，记进 `lastOpened` → 返回 `'opened'`。
- tab 形状：`{ sessionId, tabId, kind, contentId }`；`contentId` 是 `sidebar://browser/<uuid>`，**不是页面地址**。
- `resetStatusPageMemory()` 清空模块级的 `lastOpened` Map（只为测试）。

### 8.6 `todo-toggle.js`

- `toggleTodoList(doc)` → `'toggled' | 'unavailable'`。
- 面板：`doc.querySelectorAll('[data-testid="todo-panel"]')`；没有 → `undefined`。`region = doc.querySelector('[data-conversation-region="composer"]')`；有 region 时优先 `panels.find(p => region.contains(p))`，否则 `panels[0]`（先 `panels.find(...) ?? panels[0]`）。
- 按面板里第一个 `button`（header）→ 没有则 `'unavailable'`；否则 `.click()` 并返回 `'toggled'`。
- 常量：`PANEL_SELECTOR = '[data-testid="todo-panel"]'`、`COMPOSER_REGION = '[data-conversation-region="composer"]'`。
- DSH 的折叠状态在面板组件内部的 `useState` 里，没有对外句柄，所以这里只能点 header。

## 9. 样式、主题与国际化

### 9.1 样式表生命周期

`retainStylesheet(doc, id, text, path)`（[src/client/styles.js](../src/client/styles.js)）：

- 模块级 `installed: Map<id, { doc, element, refs }>`。
- `doc?.head` 不存在 → 返回空函数。
- `existing && existing.doc === doc && existing.element.isConnected` → `refs += 1`；否则创建 `<style data-plugin="dsh-keyboard-shortcut" data-path={path}>`、`textContent = text`、`doc.head.appendChild(element)`，记录 `refs: 1`。
- 返回幂等 disposer：只释放一次；`refs` 减到 0 时从 Map 删除并 `element.remove()`。
- 设置页：`id = 'dsh-keyboard-shortcut/settings-page.css'`、`path = 'src/client/settings-page.js'`；提示：`id = 'dsh-keyboard-shortcut/notices.css'`、`path = 'src/client/notices.js'`。
- 这样插件卸载时 CSS 随之移除（DSH 0.4.0 的 renderer 只移除自己装的样式表），remount 时重新注入当前文本。

### 9.2 类名与主题

| 类名前缀 | 用途 |
| --- | --- |
| `dshKbd_root` | 页面根，flex column、gap 24px、`min-width: 0` |
| `dshKbd_header`、`dshKbd_titleRow`、`dshKbd_title`、`dshKbd_intro`、`dshKbd_modified` | 页头：18px 标题、说明、已自定义数量 |
| `dshKbd_search`、`dshKbd_searchIcon`、`dshKbd_searchInput`、`dshKbd_searchClear`、`dshKbd_searchSummary` | 搜索框与结果摘要 |
| `dshKbd_section`、`dshKbd_sectionHead`、`dshKbd_sectionTitle`、`dshKbd_count`、`dshKbd_sectionText`、`dshKbd_note`、`dshKbd_disclosure`、`dshKbd_disclosureOpen`、`dshKbd_card` | 分组：13px 标题、数量徽标、说明、未绑定说明、折叠按钮、圆角卡片（`[hidden]` 强制 `display:none`） |
| `dshKbd_row`、`dshKbd_rowRecording`、`dshKbd_rowButton`、`dshKbd_rowText`、`dshKbd_rowTitle`、`dshKbd_rowHint`、`dshKbd_rowHintError`、`dshKbd_rowHintOk`、`dshKbd_control` | 行：`min-height: 56px`、整行按钮、行内提示 |
| `dshKbd_keys`、`dshKbd_key`、`dshKbd_separator` | keycap 与 `+` 分隔符 |
| `dshKbd_button`、`dshKbd_buttonQuiet`、`dshKbd_recording` | 按钮、录制高亮 |
| `dshKbd_switchRow`、`dshKbd_switchTrack`、`dshKbd_switchKnob`、`dshKbd_switchOn` | 开关（与 DSH 原语同款 token：off `--dsw-alias-border-l3` + thumb `--dsw-alias-switch-thumb`；on `--dsw-alias-brand-primary` + thumb `--dsw-alias-label-primary-foreground`，深色模式下也有清晰对比） |
| `dshKbd_empty` | 空状态 |
| `dshKbdToastRoot`、`dshKbdToast` | `shell.overlay` 提示（fixed、底部居中、`z-index: 1200`、`pointer-events: none`） |

颜色与圆角全部走 DSH 主题 token（无插件私有色值）：`--dsw-alias-bg-module-platform`、`--dsw-alias-bg-overlay`、`--dsw-alias-border-l2`、`--dsw-alias-border-l4`（有 l2 兜底）、`--dsw-alias-brand-primary`、`--dsw-alias-interactive-bg-hover`、`--dsw-alias-label-primary`、`--dsw-alias-label-secondary`、`--dsw-alias-label-tertiary`、`--dsw-alias-state-business-primary`（`--dsw-focus-ring-color` 的兜底）、`--dsw-alias-state-error-primary`、`--dsw-alias-state-success-secondary`、`--dsw-alias-border-l3`、`--dsw-alias-switch-thumb`、`--dsw-alias-label-primary-foreground`、`--dsw-alias-settings-card-stroke` / `--dsw-alias-settings-card-fill`（有 l2 / module-platform 兜底）、`--dsw-elevation-prominent`、`--dsw-radius-sm`、`--dsw-radius-md`、`--dsw-radius-xl`；提示的底部位置用 `--dsh-composer-height`（缺省 152px）。`prefers-reduced-motion: reduce` 时去掉提示动画。窄于 560px 时行允许换行（`.rowText { min-width: 120px }`、`.control { flex-wrap: wrap }`）。

### 9.3 i18n

- 命名空间 `NS = 'keyboard-shortcut'`；字典在 [src/client/locales.js](../src/client/locales.js)；`en` / `zh` 各 70 个 key。
- key 分组：`nav.title`、`page.*`、`search.*`、`section.plugin.*` / `section.core.*` / `section.input.*` / `section.fixed.*`、`section.empty`、`row.*`、`input.optimize.*` / `input.takeover.*`、`status.*`、`command.*`、`toast.*`。
- 新增文案必须同时改 `en` 与 `zh`；`test/locales.test.mjs` 检查 key 集合一致、无空串、占位符集合一致。
- 占位符用 `{name}` 这类花括号（`t('toast.permission', { name })`）。
- 目前没有未引用的 key（未用的 `row.restoreAll`、`row.fixedHint`、`group.*`、`status.saving`、`status.saved` 已删除）。

## 10. 扩展指南

| 想做的事 | 要改的地方 |
| --- | --- |
| 新增一条可改键命令 | ① `index.js` 的 `actions.set(id, { available, run })`；② `register(command(id, labelKey, aliases))`；③ 有默认绑定就在 `bindings.js` 的 `DEFAULT_BINDINGS` 加（只加 desktop 档位、过 registry code 白名单与 Web allowlist）；④ `locales.js` 加 `command.*` / toast；⑤ `docs/shortcuts.md`、两份 README；⑥ 测试（`bindings.test.mjs`、`activation.test.mjs`）；⑦ `npm run build` 后 `npm test` |
| 新增一条只读 / 原始键 | `NAV_KEYS` + `index.js` 的 observer 分支 + `service.fixedKeys()`（如需显示）+ locales；不要走 `registerFixed`（PageUp/PageDown 不在白名单）。如果 DSH 放宽了 code 白名单，才改成 `registerFixed` 并删本地表 |
| 新增偏好开关 | `prefs.js` 的 `DEFAULTS` 加字段（类型 boolean）；`settings-page.js` 加一条 `PreferenceRow`，用 `service.setPref(key, value)`；读方用 `prefs.getSnapshot()`；改变已有字段含义时升级 `STORAGE_KEY`（破坏性）；README 配置表同步 |
| 改默认绑定 | `bindings.js` 的 `DEFAULT_BINDINGS`；`test/bindings.test.mjs` 检查 desktop-only、code 合法、至少一个修饰键；`test/activation.test.mjs` 的 Web allowlist 检查；`docs/shortcuts.md` |
| 改设置页结构 / 样式 | 改 `createSettingsPage` 里的 `h(...)` 树；新 CSS 放进 `STYLESHEET` 模板串；颜色只用 `--dsw-*` token；`test/settings-page.test.mjs` 用 `react-dom/server` 渲染断言 |
| 新增一个 slot 贡献 | `ctx.slots.inject(slot, () => ctx.slots.register(options, Component))`；清理交给 `ctx.effect` / `ctx.slots.inject`；组件若读 `t` 就在 options 里加 `locale: NS`；props 以 owner 的 slot 契约为准 |
| 改设置页 service 契约 | 同时改 `createService` 返回对象、`createSettingsPage` 的 `service.*` 调用、`test/settings-page.test.mjs` 的 `serviceFor` 假对象、`test/integration.test.mjs` 的 `serviceUnderTest` |
| 改 Ctrl+/ 接管 | `open-settings.js` + `test/open-settings.test.mjs` + `test/integration.test.mjs`；注意「先清内置、后占组合」的顺序，以及用户自己钉住时 `skipped` 的语义 |
| 改样式生命周期 | `styles.js` 的 `retainStylesheet`；组件 `useEffect` 必须返回 disposer；样式表 id 在一个 document 内唯一 |
| 改文案 | `locales.js` 的 `en` 与 `zh` 同时加；保持 `test/locales.test.mjs` 通过 |

任何 `src/` 改动后：`npm run build`（更新 `lib/`）→ `npm test`（含 build check）→ 把 `lib/` 一起提交。

## 11. 已知的重复与遗留

- **`service.ownedCommandIds` 没被页面读取。** 只有 `test/settings-page.test.mjs` 的假 service 里出现；可以删，或留给未来使用。
- **`KeyboardIcon` 的 `active` prop 未使用**（slot 会传，组件只读 `size`）。
- **`createNoticeOverlay` 的 `useSyncExternalStore(notices.subscribe, notices.get)` 没有 `getServerSnapshot` 参数**；设置页的两个订阅都传了第三个参数。overlay 只在客户端渲染，SSR 渲染它会抛。
- **页面不读目录行的 `conflicts` / `aria`**：冲突提示用 `describeBinding(row.binding)` 重新计算并过滤自身；`foreignRows()` 原样返回的行带这些字段，搜索会读 `aliases`。
- **重复的小工具**：`safeStorage()` 在 `index.js` 与 `status-page.js` 各一份；`nextFrame()` 在 `open-settings.js` 与 `prompt-nav.js` 各一份；`WRITE_ATTEMPTS = 4` 在 `index.js` 与 `open-settings.js` 各写了一次。
- **DOM 层集成依赖私有形状**：`prompt-nav.js` 的 `class*="scroller"` / `class*="marks"` 片段、`[data-chat-turn]`、`[data-conversation-region]`；`status-page.js` 的 `dsh.sidebar-browser.v1.<sessionId>` 持久化形状与 `openTabs` 成员；`todo-toggle.js` 的 `data-testid="todo-panel"`。它们失效时各自降级（见 design.md 与 §8）。`open-settings.js` 已改走公共 `settingsNavigation`，不再依赖 `navCell` / `navLabel`；只有关闭快捷键参考面板仍依赖 `[data-shortcut-modal="shortcuts"]` 与模态层 Escape 行为。
- **`foreignRows()` 现在同时读取 `ctx.shortcuts.fixedCatalog`**：固定动作以只读参考行出现在「应用快捷键」表中，并参与冲突 label 解析。
- **页面打开时会调用一次 `service.setRecording(false)`**：`recordingId` 初始为 `undefined` 的 `useEffect` 会执行一次；无害，但确实会触发一次 `ctx.shortcuts.recording(false)`。
